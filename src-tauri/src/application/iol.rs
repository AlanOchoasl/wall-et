//! Conexión de solo lectura con InvertirOnline (D-055).
//!
//! Los tokens viven solo en memoria. La contraseña se usa para pedir un token y,
//! si el usuario lo eligió, queda en el Administrador de credenciales de Windows.
//! Ningún mensaje de error incluye credenciales, tokens ni respuestas de IOL.

use std::fmt;
use std::sync::Mutex;

use chrono::{DateTime, Duration, Utc};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;

use crate::application::error::AppError;
use crate::application::service_dtos::ExactMoneyDto;
use crate::domain::iol::{format_rate, parse_amount};
use crate::domain::money::Currency;
use crate::infrastructure::iol_credentials::{CredentialStore, Credentials, StoreError};
use crate::infrastructure::iol_http::{HttpResponse, IolHttp, TransportError, is_allowed_read};

/// Plazos de caución que se muestran, los más cortos primero.
const RATE_TERMS: usize = 6;
/// Margen para renovar el token antes de que venza.
const EXPIRY_MARGIN_SECONDS: i64 = 60;

struct Tokens {
    access: String,
    refresh: String,
    access_expires_at: DateTime<Utc>,
}

impl fmt::Debug for Tokens {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Tokens { .. }")
    }
}

/// Sesión en memoria; se pierde al cerrar la app.
#[derive(Debug, Default)]
pub struct IolSession {
    tokens: Mutex<Option<Tokens>>,
}

impl IolSession {
    fn with<R>(&self, action: impl FnOnce(&mut Option<Tokens>) -> R) -> R {
        let mut guard = self
            .tokens
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        action(&mut guard)
    }

    fn valid_access(&self) -> Option<String> {
        self.with(|tokens| {
            tokens
                .as_ref()
                .filter(|tokens| tokens.access_expires_at > Utc::now())
                .map(|tokens| tokens.access.clone())
        })
    }

    fn refresh_token(&self) -> Option<String> {
        self.with(|tokens| tokens.as_ref().map(|tokens| tokens.refresh.clone()))
    }

    fn set(&self, new_tokens: Tokens) {
        self.with(|tokens| *tokens = Some(new_tokens));
    }

    fn expire_access(&self) {
        self.with(|tokens| {
            if let Some(tokens) = tokens {
                tokens.access_expires_at = DateTime::<Utc>::MIN_UTC;
            }
        });
    }

    fn clear(&self) {
        self.with(|tokens| *tokens = None);
    }

    fn is_connected(&self) -> bool {
        self.with(|tokens| tokens.is_some())
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IolStatusDto {
    pub connected: bool,
    /// Hay credenciales guardadas en Windows: se conecta solo al pedir datos.
    pub remembered: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrencyBalanceDto {
    /// Disponible para operar hoy (T0).
    pub available: ExactMoneyDto,
    /// Disponible a 24, 48 y 72 horas (T1 a T3), tal como lo informa IOL.
    pub available_later: Vec<TermAmountDto>,
    /// Comprometido hoy (T0).
    pub committed: Option<ExactMoneyDto>,
    /// Total hoy (T0).
    pub total: Option<ExactMoneyDto>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TermAmountDto {
    /// "24 h", "48 h" o "72 h".
    pub term: String,
    pub amount: ExactMoneyDto,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IolBalancesDto {
    pub ars: Option<CurrencyBalanceDto>,
    pub usd: Option<CurrencyBalanceDto>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RepoRateDto {
    pub term_days: u32,
    pub due_date: String,
    /// Mejor TNA ofrecida por quien coloca, "40,50".
    pub lender_rate: Option<String>,
    /// Mejor TNA solicitada por quien toma.
    pub borrower_rate: Option<String>,
    /// La TNA de colocador alcanza el aviso del usuario (D-056).
    #[serde(default)]
    pub above_alert: bool,
}

#[derive(Deserialize)]
struct Envelope<T> {
    data: Option<T>,
}

#[derive(Deserialize)]
struct TokenData {
    access_token: String,
    refresh_token: String,
    expires_in: i64,
}

#[derive(Deserialize)]
struct BalancesData {
    ars: Option<CurrencyBalance>,
    usd: Option<CurrencyBalance>,
}

#[derive(Deserialize)]
struct CurrencyBalance {
    available: Buckets,
    committed: Option<Buckets>,
    totals: Option<Buckets>,
}

#[derive(Deserialize)]
struct Buckets {
    t0: Box<RawValue>,
    t1: Option<Box<RawValue>>,
    t2: Option<Box<RawValue>>,
    t3: Option<Box<RawValue>>,
}

#[derive(Deserialize)]
struct RepoTerm {
    term_id: Box<RawValue>,
    term_days: u32,
    due_date: Option<String>,
}

#[derive(Deserialize)]
struct RepoQuote {
    position: Option<u32>,
    bid: Option<RepoSide>,
    ask: Option<RepoSide>,
}

#[derive(Deserialize)]
struct RepoSide {
    rate: Option<Box<RawValue>>,
}

pub(crate) fn number_text(raw: &RawValue) -> Option<&str> {
    Some(raw.get()).filter(|text| *text != "null")
}

fn not_connected() -> AppError {
    AppError::new("iol_not_connected", "Conectá tu cuenta de InvertirOnline.")
}

/// Motivo que da IOL, para diagnosticar un rechazo. Se descarta si contiene
/// algún secreto del pedido y se recorta para mostrarlo.
fn iol_detail(response: &HttpResponse, secrets: &[&str]) -> Option<String> {
    let body: serde_json::Value = serde_json::from_str(&response.body).ok()?;
    let text = [
        &body["error"]["message"],
        &body["error"]["details"],
        &body["message"],
        &body["error_description"],
        &body["error"],
    ]
    .into_iter()
    .find_map(|value| value.as_str().filter(|text| !text.trim().is_empty()))?;
    if secrets
        .iter()
        .any(|secret| !secret.is_empty() && text.contains(secret))
    {
        return None;
    }
    let clean: String = text.chars().filter(|c| !c.is_control()).take(160).collect();
    Some(clean.trim().to_owned())
}

fn with_detail(message: String, detail: Option<String>) -> String {
    match detail {
        Some(detail) => format!("{message} IOL respondió: «{detail}»."),
        None => message,
    }
}

fn rejected_credentials(status: u16, detail: Option<String>) -> AppError {
    AppError::new(
        "iol_auth",
        with_detail(
            format!("InvertirOnline rechazó el usuario o la contraseña ({status})."),
            detail,
        ),
    )
    .with_field("password")
}

fn rejected_request(detail: Option<String>) -> AppError {
    AppError::new(
        "iol_error",
        with_detail(
            "InvertirOnline no aceptó el pedido de acceso (400).".to_owned(),
            detail,
        ),
    )
}

pub(crate) fn unexpected() -> AppError {
    AppError::new(
        "iol_error",
        "InvertirOnline respondió con datos inesperados.",
    )
}

fn status_error(status: u16) -> AppError {
    AppError::new(
        "iol_error",
        format!("InvertirOnline respondió con un error ({status})."),
    )
}

fn transport_error(error: TransportError) -> AppError {
    match error {
        TransportError::Network => AppError::new(
            "iol_network",
            "No se pudo conectar con InvertirOnline. Revisá tu conexión.",
        ),
        TransportError::NotAllowed => AppError::new(
            "internal",
            "La app solo puede leer datos de InvertirOnline.",
        ),
    }
}

fn store_error(_: StoreError) -> AppError {
    AppError::new(
        "iol_credentials",
        "No se pudo usar el Administrador de credenciales de Windows.",
    )
}

fn parse_data<T: DeserializeOwned>(response: &HttpResponse) -> Result<T, AppError> {
    serde_json::from_str::<Envelope<T>>(&response.body)
        .ok()
        .and_then(|envelope| envelope.data)
        .ok_or_else(unexpected)
}

pub struct Iol<'a, H: IolHttp, C: CredentialStore> {
    pub session: &'a IolSession,
    pub http: &'a H,
    pub store: &'a C,
}

impl<H: IolHttp, C: CredentialStore> Iol<'_, H, C> {
    pub fn status(&self) -> Result<IolStatusDto, AppError> {
        Ok(IolStatusDto {
            connected: self.session.is_connected(),
            remembered: self.store.load().map_err(store_error)?.is_some(),
        })
    }

    pub fn connect(
        &self,
        username: &str,
        password: &str,
        remember: bool,
    ) -> Result<IolStatusDto, AppError> {
        let username = username.trim();
        if username.is_empty() {
            return Err(
                AppError::new("validation", "Ingresá tu usuario de InvertirOnline.")
                    .with_field("username"),
            );
        }
        if password.is_empty() {
            return Err(
                AppError::new("validation", "Ingresá tu contraseña.").with_field("password")
            );
        }

        let tokens = self.request_tokens(&serde_json::json!({
            "grant_type": "password",
            "username": username,
            "password": password,
        }))?;
        self.session.set(tokens);

        if remember {
            self.store
                .save(&Credentials {
                    username: username.to_owned(),
                    password: password.to_owned(),
                })
                .map_err(store_error)?;
        } else {
            self.store.delete().map_err(store_error)?;
        }
        self.status()
    }

    /// Cierra la sesión y borra las credenciales guardadas.
    pub fn disconnect(&self) -> Result<IolStatusDto, AppError> {
        self.session.clear();
        self.store.delete().map_err(store_error)?;
        self.status()
    }

    pub fn balances(&self) -> Result<IolBalancesDto, AppError> {
        let data: BalancesData = self.get("/broker/accounts/AR/balances")?;
        let convert = |balance: Option<CurrencyBalance>, currency| -> Result<_, AppError> {
            balance
                .map(|balance| {
                    let amount = |raw: &RawValue| -> Result<Option<ExactMoneyDto>, AppError> {
                        number_text(raw)
                            .map(|text| {
                                parse_amount(text, currency)
                                    .map(|money| ExactMoneyDto::from(&money))
                                    .map_err(|_| unexpected())
                            })
                            .transpose()
                    };
                    let available = amount(&balance.available.t0)?.ok_or_else(unexpected)?;
                    let mut available_later = Vec::new();
                    for (term, raw) in [
                        ("24 h", &balance.available.t1),
                        ("48 h", &balance.available.t2),
                        ("72 h", &balance.available.t3),
                    ] {
                        if let Some(amount) = raw.as_deref().map(amount).transpose()?.flatten() {
                            available_later.push(TermAmountDto {
                                term: term.to_owned(),
                                amount,
                            });
                        }
                    }
                    Ok(CurrencyBalanceDto {
                        available,
                        available_later,
                        committed: balance
                            .committed
                            .as_ref()
                            .map(|buckets| amount(&buckets.t0))
                            .transpose()?
                            .flatten(),
                        total: balance
                            .totals
                            .as_ref()
                            .map(|buckets| amount(&buckets.t0))
                            .transpose()?
                            .flatten(),
                    })
                })
                .transpose()
        };
        Ok(IolBalancesDto {
            ars: convert(data.ars, Currency::Ars)?,
            usd: convert(data.usd, Currency::Usd)?,
        })
    }

    pub fn repo_rates(&self, currency: &str) -> Result<Vec<RepoRateDto>, AppError> {
        if currency != "ARS" && currency != "USD" {
            return Err(AppError::new("validation", "Elegí ARS o USD.").with_field("currency"));
        }
        let mut terms: Vec<RepoTerm> = self.get(&format!(
            "/broker/market-data/repos/terms?currency={currency}"
        ))?;
        terms.sort_by_key(|term| term.term_days);
        terms.truncate(RATE_TERMS);

        terms
            .into_iter()
            .map(|term| {
                let term_id = term.term_id.get();
                if term_id.is_empty() || !term_id.bytes().all(|byte| byte.is_ascii_digit()) {
                    return Err(unexpected());
                }
                let quotes: Vec<RepoQuote> = self.get(&format!(
                    "/broker/market-data/repos/quotes?term_id={term_id}&currency={currency}"
                ))?;
                let best = quotes
                    .iter()
                    .min_by_key(|quote| quote.position.unwrap_or(u32::MAX));
                let rate = |side: Option<&RepoSide>| -> Result<Option<String>, AppError> {
                    side.and_then(|side| side.rate.as_deref())
                        .and_then(number_text)
                        .map(|text| format_rate(text).map_err(|_| unexpected()))
                        .transpose()
                };
                Ok(RepoRateDto {
                    term_days: term.term_days,
                    due_date: term.due_date.unwrap_or_default(),
                    lender_rate: rate(best.and_then(|quote| quote.bid.as_ref()))?,
                    borrower_rate: rate(best.and_then(|quote| quote.ask.as_ref()))?,
                    above_alert: false,
                })
            })
            .collect()
    }

    fn request_tokens(&self, body: &serde_json::Value) -> Result<Tokens, AppError> {
        let response = self
            .http
            .request_token(&body.to_string())
            .map_err(transport_error)?;
        match response.status {
            200 | 201 => {
                let data: TokenData = parse_data(&response)?;
                let lifetime =
                    Duration::seconds(data.expires_in.saturating_sub(EXPIRY_MARGIN_SECONDS));
                Ok(Tokens {
                    access: data.access_token,
                    refresh: data.refresh_token,
                    access_expires_at: Utc::now() + lifetime,
                })
            }
            400 | 401 => {
                let secrets = [
                    body["password"].as_str().unwrap_or_default(),
                    body["refresh_token"].as_str().unwrap_or_default(),
                ];
                let detail = iol_detail(&response, &secrets);
                if response.status == 400 {
                    Err(rejected_request(detail))
                } else {
                    Err(rejected_credentials(401, detail))
                }
            }
            status => Err(status_error(status)),
        }
    }

    /// Token vigente: renueva con el de renovación o con las credenciales guardadas.
    fn access_token(&self) -> Result<String, AppError> {
        if let Some(access) = self.session.valid_access() {
            return Ok(access);
        }
        if let Some(refresh) = self.session.refresh_token() {
            match self.request_tokens(&serde_json::json!({
                "grant_type": "refresh_token",
                "refresh_token": refresh,
            })) {
                Ok(tokens) => {
                    let access = tokens.access.clone();
                    self.session.set(tokens);
                    return Ok(access);
                }
                Err(error) if error.code == "iol_network" => return Err(error),
                Err(_) => self.session.clear(),
            }
        }
        let credentials = self
            .store
            .load()
            .map_err(store_error)?
            .ok_or_else(not_connected)?;
        let tokens = self.request_tokens(&serde_json::json!({
            "grant_type": "password",
            "username": credentials.username,
            "password": credentials.password,
        }))?;
        let access = tokens.access.clone();
        self.session.set(tokens);
        Ok(access)
    }

    pub(crate) fn get<T: DeserializeOwned>(&self, path: &str) -> Result<T, AppError> {
        if !is_allowed_read(path) {
            return Err(transport_error(TransportError::NotAllowed));
        }
        let mut response = self
            .http
            .get(path, &self.access_token()?)
            .map_err(transport_error)?;
        if response.status == 401 {
            self.session.expire_access();
            response = self
                .http
                .get(path, &self.access_token()?)
                .map_err(transport_error)?;
        }
        match response.status {
            200 => parse_data(&response),
            401 => {
                self.session.clear();
                Err(not_connected())
            }
            status => Err(status_error(status)),
        }
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use std::cell::RefCell;
    use std::collections::VecDeque;

    use super::*;

    #[derive(Default)]
    pub(crate) struct FakeHttp {
        responses: RefCell<VecDeque<HttpResponse>>,
        pub(crate) calls: RefCell<Vec<String>>,
    }

    impl FakeHttp {
        pub(crate) fn reply(self, status: u16, body: &str) -> Self {
            self.responses.borrow_mut().push_back(HttpResponse {
                status,
                body: body.to_owned(),
            });
            self
        }

        fn next(&self, call: String) -> Result<HttpResponse, TransportError> {
            self.calls.borrow_mut().push(call);
            self.responses
                .borrow_mut()
                .pop_front()
                .ok_or(TransportError::Network)
        }
    }

    impl IolHttp for FakeHttp {
        fn request_token(&self, body: &str) -> Result<HttpResponse, TransportError> {
            let grant: serde_json::Value = serde_json::from_str(body).unwrap();
            self.next(format!("token:{}", grant["grant_type"].as_str().unwrap()))
        }

        fn get(&self, path: &str, access_token: &str) -> Result<HttpResponse, TransportError> {
            self.next(format!("get:{path}:{access_token}"))
        }
    }

    #[derive(Default)]
    pub(crate) struct FakeStore(RefCell<Option<Credentials>>);

    impl CredentialStore for FakeStore {
        fn load(&self) -> Result<Option<Credentials>, StoreError> {
            Ok(self.0.borrow().clone())
        }
        fn save(&self, credentials: &Credentials) -> Result<(), StoreError> {
            *self.0.borrow_mut() = Some(credentials.clone());
            Ok(())
        }
        fn delete(&self) -> Result<(), StoreError> {
            *self.0.borrow_mut() = None;
            Ok(())
        }
    }

    pub(crate) fn token(access: &str, expires_in: i64) -> String {
        format!(
            r#"{{"meta":{{"status_code":200}},"data":{{"access_token":"{access}","refresh_token":"r-{access}","expires_in":{expires_in},"expires_at":"2026-12-14T00:00:00Z","token_type":"bearer"}},"error":null}}"#
        )
    }

    pub(crate) fn data(json: &str) -> String {
        format!(r#"{{"meta":{{}},"data":{json},"error":null}}"#)
    }

    const BALANCES: &str = r#"{"ars":{"currency":"ARS","totals":{"t0":1},"available":{"t0":1234567.895,"t1":0,"t2":0,"t3":0},"available_for_withdrawal":0},"usd":{"currency":"USD","available":{"t0":150.5}}}"#;

    #[test]
    fn conecta_recuerda_y_lee_el_saldo_disponible() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(200, &data(BALANCES));
        let store = FakeStore::default();
        let iol = Iol {
            session: &session,
            http: &http,
            store: &store,
        };

        let status = iol.connect(" usuario ", "clave", true).unwrap();
        assert_eq!(
            status,
            IolStatusDto {
                connected: true,
                remembered: true
            }
        );
        assert_eq!(store.0.borrow().as_ref().unwrap().username, "usuario");

        let balances = iol.balances().unwrap();
        let ars = balances.ars.unwrap();
        assert_eq!(ars.available.rounded_minor, "123456790");
        assert_eq!(
            ars.available_later
                .iter()
                .map(|later| later.term.as_str())
                .collect::<Vec<_>>(),
            ["24 h", "48 h", "72 h"]
        );
        assert_eq!(ars.total.unwrap().rounded_minor, "100");
        assert!(ars.committed.is_none());
        assert_eq!(balances.usd.unwrap().available.rounded_minor, "15050");
        assert_eq!(
            *http.calls.borrow(),
            vec!["token:password", "get:/broker/accounts/AR/balances:a1"]
        );
    }

    #[test]
    fn credenciales_rechazadas_no_se_guardan() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(401, r#"{"data":null,"error":{"message":"Usuario o contraseña incorrectos.","code":"401"}}"#)
            .reply(400, r#"{"data":null,"error":{"message":"La clave mala-123 no es válida"}}"#)
            .reply(400, "<html>Bad Request</html>");
        let store = FakeStore::default();
        let iol = Iol {
            session: &session,
            http: &http,
            store: &store,
        };

        let error = iol.connect("usuario", "mala-123", true).unwrap_err();
        assert_eq!(
            (error.code.as_str(), error.field.as_deref()),
            ("iol_auth", Some("password"))
        );
        assert_eq!(
            error.message,
            "InvertirOnline rechazó el usuario o la contraseña (401). IOL respondió: «Usuario o contraseña incorrectos.»."
        );

        let echoed = iol.connect("usuario", "mala-123", true).unwrap_err();
        assert_eq!(
            echoed.message,
            "InvertirOnline no aceptó el pedido de acceso (400)."
        );
        assert!(!echoed.message.contains("mala-123"));

        let html = iol.connect("usuario", "mala-123", true).unwrap_err();
        assert_eq!((html.code.as_str(), html.field), ("iol_error", None));
        assert_eq!(
            iol.status().unwrap(),
            IolStatusDto {
                connected: false,
                remembered: false
            }
        );
    }

    #[test]
    fn sin_recordar_borra_lo_guardado_y_desconectar_limpia_todo() {
        let session = IolSession::default();
        let http = FakeHttp::default().reply(200, &token("a1", 900));
        let store = FakeStore::default();
        store
            .save(&Credentials {
                username: "viejo".into(),
                password: "x".into(),
            })
            .unwrap();
        let iol = Iol {
            session: &session,
            http: &http,
            store: &store,
        };

        assert!(!iol.connect("usuario", "clave", false).unwrap().remembered);
        assert_eq!(
            iol.disconnect().unwrap(),
            IolStatusDto {
                connected: false,
                remembered: false
            }
        );
        assert_eq!(iol.balances().unwrap_err().code, "iol_not_connected");
    }

    #[test]
    fn renueva_el_token_vencido_y_reintenta_ante_un_401() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 0))
            .reply(200, &token("a2", 900))
            .reply(401, "{}")
            .reply(200, &token("a3", 900))
            .reply(200, &data(BALANCES));
        let store = FakeStore::default();
        let iol = Iol {
            session: &session,
            http: &http,
            store: &store,
        };

        iol.connect("usuario", "clave", false).unwrap();
        iol.balances().unwrap();

        assert_eq!(
            *http.calls.borrow(),
            vec![
                "token:password",
                "token:refresh_token",
                "get:/broker/accounts/AR/balances:a2",
                "token:refresh_token",
                "get:/broker/accounts/AR/balances:a3",
            ]
        );
    }

    #[test]
    fn con_credenciales_guardadas_se_conecta_solo_al_pedir_datos() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(200, &data(BALANCES));
        let store = FakeStore::default();
        store
            .save(&Credentials {
                username: "usuario".into(),
                password: "clave".into(),
            })
            .unwrap();
        let iol = Iol {
            session: &session,
            http: &http,
            store: &store,
        };

        assert_eq!(
            iol.status().unwrap(),
            IolStatusDto {
                connected: false,
                remembered: true
            }
        );
        iol.balances().unwrap();
        assert!(iol.status().unwrap().connected);
    }

    #[test]
    fn muestra_las_tasas_de_los_plazos_mas_cortos() {
        let session = IolSession::default();
        let terms = data(
            r#"[{"term_id":7,"term_days":7,"min_amount":0,"max_amount":0,"due_date":"2026-12-21"},
                {"term_id":1,"term_days":1,"min_amount":0,"max_amount":0,"due_date":"2026-12-15"}]"#,
        );
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(200, &terms)
            .reply(
                200,
                &data(r#"[{"position":2,"bid":{"rate":30,"amount":1},"ask":{"rate":29,"amount":1}},
                          {"position":1,"bid":{"rate":32.125,"amount":1},"ask":{"rate":31.5,"amount":1}}]"#),
            )
            .reply(200, &data("[]"));
        let store = FakeStore::default();
        let iol = Iol {
            session: &session,
            http: &http,
            store: &store,
        };
        iol.connect("usuario", "clave", false).unwrap();

        let rates = iol.repo_rates("ARS").unwrap();

        assert_eq!(
            rates,
            vec![
                RepoRateDto {
                    term_days: 1,
                    due_date: "2026-12-15".into(),
                    lender_rate: Some("32,13".into()),
                    borrower_rate: Some("31,50".into()),
                    above_alert: false,
                },
                RepoRateDto {
                    term_days: 7,
                    due_date: "2026-12-21".into(),
                    lender_rate: None,
                    borrower_rate: None,
                    above_alert: false,
                },
            ]
        );
        assert_eq!(
            http.calls.borrow()[2],
            "get:/broker/market-data/repos/quotes?term_id=1&currency=ARS:a1"
        );
        assert_eq!(
            iol.repo_rates("EUR").unwrap_err().field.as_deref(),
            Some("currency")
        );
    }

    #[test]
    fn rechaza_identificadores_de_plazo_que_alteren_la_ruta() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(200, &data(r#"[{"term_id":"1&x=/orders","term_days":1}]"#));
        let store = FakeStore::default();
        let iol = Iol {
            session: &session,
            http: &http,
            store: &store,
        };
        iol.connect("usuario", "clave", false).unwrap();

        assert_eq!(iol.repo_rates("ARS").unwrap_err().code, "iol_error");
        assert_eq!(http.calls.borrow().len(), 2);
    }

    #[test]
    fn el_debug_de_la_sesion_no_muestra_tokens() {
        let session = IolSession::default();
        session.set(Tokens {
            access: "secreto-a".into(),
            refresh: "secreto-r".into(),
            access_expires_at: Utc::now(),
        });
        assert!(!format!("{session:?}").contains("secreto"));
    }
}
