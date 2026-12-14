//! Conexión HTTPS con InvertirOnline, solo de lectura (D-055).
//!
//! Solo existen dos operaciones: pedir un token y leer rutas de una lista
//! cerrada. No hay forma de enviar órdenes, colocar cauciones ni mover dinero.

use std::time::Duration;

pub const BASE_URL: &str = "https://api.iolinversiones.com";
const TOKEN_PATH: &str = "/auth/token";

/// Lecturas permitidas. Las que terminan en "?" admiten parámetros.
const READ_ONLY_PATHS: [&str; 6] = [
    "/broker/accounts/AR/balances",
    "/broker/accounts/AR/positions?",
    "/broker/accounts/AR/portfolio/history?",
    "/broker/accounts/activities?",
    "/broker/market-data/repos/terms?",
    "/broker/market-data/repos/quotes?",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HttpResponse {
    pub status: u16,
    pub body: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TransportError {
    /// Sin conexión, tiempo agotado o respuesta ilegible.
    Network,
    /// Ruta fuera de la lista de lecturas permitidas.
    NotAllowed,
}

pub trait IolHttp {
    /// POST del token; el cuerpo lleva credenciales o el token de renovación.
    fn request_token(&self, body: &str) -> Result<HttpResponse, TransportError>;
    /// GET de una ruta permitida con el token de acceso.
    fn get(&self, path: &str, access_token: &str) -> Result<HttpResponse, TransportError>;
}

pub fn is_allowed_read(path: &str) -> bool {
    READ_ONLY_PATHS
        .iter()
        .any(|allowed| path == *allowed || (allowed.ends_with('?') && path.starts_with(allowed)))
}

pub struct UreqHttp {
    agent: ureq::Agent,
}

impl Default for UreqHttp {
    fn default() -> Self {
        let config = ureq::Agent::config_builder()
            .http_status_as_error(false)
            .https_only(true)
            .max_redirects(0)
            .timeout_global(Some(Duration::from_secs(20)))
            .build();
        Self {
            agent: config.into(),
        }
    }
}

fn read(response: ureq::http::Response<ureq::Body>) -> Result<HttpResponse, TransportError> {
    let status = response.status().as_u16();
    let body = response
        .into_body()
        .read_to_string()
        .map_err(|_| TransportError::Network)?;
    Ok(HttpResponse { status, body })
}

impl IolHttp for UreqHttp {
    fn request_token(&self, body: &str) -> Result<HttpResponse, TransportError> {
        let response = self
            .agent
            .post(format!("{BASE_URL}{TOKEN_PATH}"))
            .header("Content-Type", "application/json")
            .send(body)
            .map_err(|_| TransportError::Network)?;
        read(response)
    }

    fn get(&self, path: &str, access_token: &str) -> Result<HttpResponse, TransportError> {
        if !is_allowed_read(path) {
            return Err(TransportError::NotAllowed);
        }
        let response = self
            .agent
            .get(format!("{BASE_URL}{path}"))
            .header("Authorization", format!("Bearer {access_token}"))
            .call()
            .map_err(|_| TransportError::Network)?;
        read(response)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solo_permite_las_lecturas_de_la_lista() {
        assert!(is_allowed_read("/broker/accounts/AR/balances"));
        assert!(is_allowed_read(
            "/broker/market-data/repos/terms?currency=ARS"
        ));
        assert!(is_allowed_read(
            "/broker/market-data/repos/quotes?term_id=1&currency=ARS"
        ));
        assert!(is_allowed_read(
            "/broker/accounts/AR/positions?valuation_currency=MEP"
        ));
        assert!(is_allowed_read(
            "/broker/accounts/activities?start_date=2026-12-01&end_date=2026-12-31"
        ));

        for path in [
            "/broker/orders",
            "/broker/repos",
            "/broker/accounts/AR/balances/../../orders",
            "/broker/accounts/AR/balancesX",
            "/broker/accounts/AR/positions",
            "/broker/market-data/repos/terms",
            "/broker/mutual-funds/redemptions",
            "/broker/accounts/activities",
            "/broker/accounts/activities/operations?start_date=2026-12-01",
            "/broker/accounts/US/positions?valuation_currency=USD",
        ] {
            assert!(!is_allowed_read(path), "{path}");
        }
    }

    #[test]
    fn el_cliente_real_rechaza_rutas_no_permitidas_sin_conectarse() {
        let http = UreqHttp::default();
        assert_eq!(
            http.get("/broker/orders", "token"),
            Err(TransportError::NotAllowed)
        );
    }
}
