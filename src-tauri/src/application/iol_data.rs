//! Cartera, operaciones de caución y aviso de tasa de InvertirOnline (D-056).
//!
//! Todo es de solo lectura. Los formatos salen de la documentación oficial de
//! IOL; los campos que faltan o no se reconocen se muestran vacíos en lugar de
//! inventarse.

use std::collections::BTreeSet;
use std::sync::Mutex;

use chrono::{Datelike, Duration, NaiveDate};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;

use crate::application::error::AppError;
use crate::application::iol::{Iol, RepoRateDto, number_text, unexpected};
use crate::application::service_dtos::ExactMoneyDto;
use crate::application::settings_repository::{SettingKey, SettingsRepository};
use crate::domain::error::DomainError;
use crate::domain::iol::{
    Decimal, format_hundredths, format_quantity, format_rate, implied_tna, parse_amount,
    parse_rate_input, rate_hundredths, ratio_amount,
};
use crate::domain::money::Currency;
use crate::infrastructure::iol_credentials::CredentialStore;
use crate::infrastructure::iol_http::IolHttp;

// ---------------------------------------------------------------- Cartera

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PositionDto {
    pub symbol: String,
    pub name: String,
    pub kind: String,
    pub quantity: Option<String>,
    /// Precio actual en la moneda del activo.
    pub price: Option<ExactMoneyDto>,
    /// Costo promedio en la moneda del activo.
    pub average_cost: Option<ExactMoneyDto>,
    /// Ganancia o pérdida no realizada, en la moneda de valuación.
    pub profit_loss: Option<ExactMoneyDto>,
    pub profit_loss_percent: Option<String>,
    pub weight_percent: Option<String>,
    /// "gain", "loss" o nulo, según el signo de la ganancia o pérdida (D-058).
    pub trend: Option<String>,
    #[serde(skip)]
    weight: Option<Decimal>,
}

/// Posiciones de un mismo tipo de instrumento, con su parte de la cartera (D-058).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortfolioGroupDto {
    pub label: String,
    /// Color del gráfico, de 0 a 7 en orden fijo (paleta categórica).
    pub color: usize,
    /// Suma de los pesos que informa IOL: "82,27".
    pub weight_percent: String,
    /// Inicio y largo del arco del anillo, sobre 100: "0.00" y "81.67".
    pub arc_start: String,
    pub arc_length: String,
    pub positions: Vec<PositionDto>,
}

/// Máximo de grupos del gráfico; el resto se junta en "Otros".
const MAX_GROUPS: usize = 8;
/// Separación entre porciones del anillo, sobre 100.
const ARC_GAP_HUNDREDTHS: i128 = 60;

/// Nombre del grupo según el tipo que informa IOL.
fn group_label(kind: &str) -> String {
    let upper = kind.trim().to_uppercase();
    let label = if upper.contains("CAUCI") {
        "Cauciones"
    } else if upper.contains("CEDEAR") {
        "CEDEARs"
    } else if upper.contains("PUBLICO") || upper.contains("PÚBLICO") || upper.contains("BONO") {
        "Bonos"
    } else if upper.contains("ACCION") {
        "Acciones"
    } else if upper.contains("OBLIGACION") || upper == "ON" {
        "Obligaciones negociables"
    } else if upper.contains("FONDO") || upper.contains("FCI") {
        "Fondos comunes"
    } else if upper.contains("LETRA") {
        "Letras"
    } else if upper.is_empty() {
        "Otros"
    } else {
        return kind.trim().to_owned();
    };
    label.to_owned()
}

fn dot_hundredths(value: i128) -> String {
    format_hundredths(value).replace(',', ".")
}

/// Agrupa por instrumento, de mayor a menor peso, y calcula los arcos del anillo.
fn group_positions(positions: Vec<PositionDto>) -> Vec<PortfolioGroupDto> {
    let mut groups: Vec<(String, i128, Vec<PositionDto>)> = Vec::new();
    for position in positions {
        let label = group_label(&position.kind);
        let weight = position.weight.and_then(Decimal::hundredths).unwrap_or(0);
        match groups.iter_mut().find(|group| group.0 == label) {
            Some(group) => {
                group.1 += weight;
                group.2.push(position);
            }
            None => groups.push((label, weight, vec![position])),
        }
    }
    groups.sort_by_key(|group| std::cmp::Reverse(group.1));
    if groups.len() > MAX_GROUPS {
        let rest = groups.split_off(MAX_GROUPS - 1);
        let mut other = (String::from("Otros"), 0, Vec::new());
        for (_, weight, positions) in rest {
            other.1 += weight;
            other.2.extend(positions);
        }
        groups.push(other);
    }

    let total: i128 = groups.iter().map(|group| group.1).sum();
    let several = groups.iter().filter(|group| group.1 > 0).count() > 1;
    let mut start = 0;
    groups
        .into_iter()
        .enumerate()
        .map(|(index, (label, weight, positions))| {
            let share = if total > 0 {
                (weight * 10_000 + total / 2) / total
            } else {
                0
            };
            let length = if several && share > ARC_GAP_HUNDREDTHS * 2 {
                share - ARC_GAP_HUNDREDTHS
            } else {
                share
            };
            let group = PortfolioGroupDto {
                label,
                color: index,
                weight_percent: format_hundredths(weight),
                arc_start: dot_hundredths(start),
                arc_length: dot_hundredths(length),
                positions,
            };
            start += share;
            group
        })
        .collect()
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortfolioDto {
    /// "ARS" o "MEP".
    pub valuation: String,
    pub total: ExactMoneyDto,
    /// Posiciones agrupadas por instrumento (D-058).
    pub groups: Vec<PortfolioGroupDto>,
    /// Pesos por dólar MEP según IOL, si está disponible.
    pub mep_rate: Option<ExactMoneyDto>,
    pub mep_date: Option<String>,
    /// La cotización sale de comparar la valuación en pesos y en MEP de IOL,
    /// porque el historial de la cuenta no la informó.
    pub mep_implied: bool,
}

#[derive(Deserialize)]
struct PositionsData {
    currency: Option<String>,
    total_market_value: Box<RawValue>,
    #[serde(default)]
    positions: Vec<Position>,
}

#[derive(Deserialize)]
struct Position {
    instrument: Instrument,
    quantity: Option<Box<RawValue>>,
    cost_basis: Option<CostBasis>,
    market_value: Option<MarketValue>,
    profit_loss: Option<ProfitLoss>,
    portfolio_weight_percent: Option<Box<RawValue>>,
}

#[derive(Deserialize)]
struct Instrument {
    symbol: String,
    name: Option<String>,
    #[serde(rename = "type")]
    kind: Option<String>,
    currency: Option<String>,
}

#[derive(Deserialize)]
struct CostBasis {
    average_entry_price: Option<Box<RawValue>>,
}

#[derive(Deserialize)]
struct MarketValue {
    current_price: Option<Box<RawValue>>,
}

#[derive(Deserialize)]
struct ProfitLoss {
    unrealized_pl: Option<Box<RawValue>>,
    unrealized_pl_percent: Option<Box<RawValue>>,
}

#[derive(Deserialize)]
struct HistoryData {
    #[serde(default)]
    history: Vec<HistoryDay>,
}

#[derive(Deserialize)]
struct HistoryDay {
    date: String,
    exchange_rate: Option<ExchangeRate>,
}

#[derive(Deserialize)]
struct ExchangeRate {
    mep: Option<Box<RawValue>>,
}

/// Moneda de un texto de IOL ("ARS", "USD", "MEP", "peso_Argentino", "CI AR$"...).
fn currency_of(text: &str) -> Option<Currency> {
    let text = text.to_ascii_uppercase();
    if text.contains("USD")
        || text.contains("US$")
        || text.contains("DOLAR")
        || text.contains("MEP")
        || text.contains("CCL")
    {
        Some(Currency::Usd)
    } else if text.contains("ARS") || text.contains("AR$") || text.contains("PESO") {
        Some(Currency::Ars)
    } else {
        None
    }
}

fn money(raw: Option<&RawValue>, currency: Option<Currency>) -> Option<ExactMoneyDto> {
    let text = number_text(raw?)?;
    parse_amount(text, currency?)
        .ok()
        .map(|money| ExactMoneyDto::from(&money))
}

fn percent(raw: Option<&RawValue>) -> Option<String> {
    format_rate(number_text(raw?)?).ok()
}

impl<H: IolHttp, C: CredentialStore> Iol<'_, H, C> {
    /// Cartera valuada en pesos ("ARS") o en dólares MEP ("MEP").
    pub fn portfolio(&self, valuation: &str, today: NaiveDate) -> Result<PortfolioDto, AppError> {
        if valuation != "ARS" && valuation != "MEP" {
            return Err(
                AppError::new("validation", "Elegí pesos o dólar MEP.").with_field("valuation")
            );
        }
        let data: PositionsData = self.get(&format!(
            "/broker/accounts/AR/positions?valuation_currency={valuation}"
        ))?;
        let valuation_currency =
            data.currency
                .as_deref()
                .and_then(currency_of)
                .unwrap_or(if valuation == "MEP" {
                    Currency::Usd
                } else {
                    Currency::Ars
                });
        let total = money(Some(&data.total_market_value), Some(valuation_currency))
            .ok_or_else(unexpected)?;

        let positions = data
            .positions
            .into_iter()
            .map(|position| {
                let own = position
                    .instrument
                    .currency
                    .as_deref()
                    .and_then(currency_of);
                let profit = position
                    .profit_loss
                    .as_ref()
                    .and_then(|pl| decimal(pl.unrealized_pl.as_deref()));
                PositionDto {
                    trend: profit.and_then(|profit| {
                        if profit.is_positive() {
                            Some("gain".to_owned())
                        } else if profit.is_negative() {
                            Some("loss".to_owned())
                        } else {
                            None
                        }
                    }),
                    weight: decimal(position.portfolio_weight_percent.as_deref()),
                    name: position.instrument.name.unwrap_or_default(),
                    kind: position.instrument.kind.unwrap_or_default(),
                    quantity: position
                        .quantity
                        .as_deref()
                        .and_then(number_text)
                        .and_then(|text| format_quantity(text).ok()),
                    price: money(
                        position
                            .market_value
                            .as_ref()
                            .and_then(|value| value.current_price.as_deref()),
                        own,
                    ),
                    average_cost: money(
                        position
                            .cost_basis
                            .as_ref()
                            .and_then(|cost| cost.average_entry_price.as_deref()),
                        own,
                    ),
                    profit_loss: money(
                        position
                            .profit_loss
                            .as_ref()
                            .and_then(|pl| pl.unrealized_pl.as_deref()),
                        Some(valuation_currency),
                    ),
                    profit_loss_percent: percent(
                        position
                            .profit_loss
                            .as_ref()
                            .and_then(|pl| pl.unrealized_pl_percent.as_deref()),
                    ),
                    weight_percent: percent(position.portfolio_weight_percent.as_deref()),
                    symbol: position.instrument.symbol,
                }
            })
            .collect();

        // La cotización MEP es un dato extra: si falla, la cartera se muestra igual.
        let (mut mep_rate, mep_date) = self.mep_rate(today).unwrap_or((None, None));
        let mut mep_implied = false;
        if mep_rate.is_none() {
            let other = if valuation == "MEP" { "ARS" } else { "MEP" };
            if let Ok(other_data) = self.get::<PositionsData>(&format!(
                "/broker/accounts/AR/positions?valuation_currency={other}"
            )) {
                let (pesos, dollars) = if valuation == "MEP" {
                    (&other_data.total_market_value, &data.total_market_value)
                } else {
                    (&data.total_market_value, &other_data.total_market_value)
                };
                mep_rate = number_text(pesos)
                    .zip(number_text(dollars))
                    .and_then(|(pesos, dollars)| {
                        ratio_amount(pesos, dollars, Currency::Ars).ok().flatten()
                    })
                    .map(|rate| ExactMoneyDto::from(&rate));
                mep_implied = mep_rate.is_some();
            }
        }
        Ok(PortfolioDto {
            valuation: valuation.to_owned(),
            total,
            groups: group_positions(positions),
            mep_rate,
            mep_date,
            mep_implied,
        })
    }

    /// Última cotización MEP de la última semana, del historial de la cuenta.
    fn mep_rate(
        &self,
        today: NaiveDate,
    ) -> Result<(Option<ExactMoneyDto>, Option<String>), AppError> {
        let start = today - Duration::days(7);
        let data: HistoryData = self.get(&format!(
            "/broker/accounts/AR/portfolio/history?start_date={start}&end_date={today}"
        ))?;
        let latest = data
            .history
            .into_iter()
            .filter_map(|day| {
                let rate = money(day.exchange_rate?.mep.as_deref(), Some(Currency::Ars))?;
                Some((day.date, rate))
            })
            .max_by(|left, right| left.0.cmp(&right.0));
        Ok(match latest {
            Some((date, rate)) => (Some(rate), Some(date.chars().take(10).collect())),
            None => (None, None),
        })
    }
}

// ------------------------------------------------- Operaciones de caución

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RepoActivityDto {
    pub id: String,
    /// "Colocación", "Liquidación", "Caución tomadora" o "Liquidación tomadora".
    pub kind: String,
    pub trade_date: String,
    pub settlement_date: String,
    pub net_amount: Option<ExactMoneyDto>,
    pub commission: Option<ExactMoneyDto>,
    pub vat: Option<ExactMoneyDto>,
    pub other: Option<ExactMoneyDto>,
    /// "Completada", "Pendiente" o "Cancelada".
    pub status: String,
}

#[derive(Deserialize)]
struct Activity {
    id: Box<RawValue>,
    activity_type: String,
    account_type: Option<String>,
    currency: Option<String>,
    fees: Option<Fees>,
    net_amount: Option<Box<RawValue>>,
    settlement_date: Option<String>,
    status: Option<String>,
    trade_date: Option<String>,
}

#[derive(Deserialize)]
struct Fees {
    commission: Option<Box<RawValue>>,
    other: Option<Box<RawValue>>,
    vat: Option<Box<RawValue>>,
}

fn repo_kind(activity_type: &str) -> Option<&'static str> {
    match activity_type {
        "Collateral" => Some("Colocación"),
        "Collateral Liquidation" => Some("Liquidación"),
        "Collateral Taker" => Some("Caución tomadora"),
        "Collateral Taker Liquidation" => Some("Liquidación tomadora"),
        _ => None,
    }
}

fn status_label(status: &str) -> String {
    match status {
        "completed" => "Completada".to_owned(),
        "pending" => "Pendiente".to_owned(),
        "cancelled" => "Cancelada".to_owned(),
        other => other.to_owned(),
    }
}

fn day(text: Option<String>) -> String {
    text.map(|text| text.chars().take(10).collect())
        .unwrap_or_default()
}

/// Primer y último día de un mes "AAAA-MM".
fn month_range(month: &str) -> Result<(NaiveDate, NaiveDate), AppError> {
    let invalid = || AppError::new("validation", "Elegí un mes válido.").with_field("month");
    let first =
        NaiveDate::parse_from_str(&format!("{month}-01"), "%Y-%m-%d").map_err(|_| invalid())?;
    if month.len() != 7 {
        return Err(invalid());
    }
    let next = if first.month() == 12 {
        NaiveDate::from_ymd_opt(first.year() + 1, 1, 1)
    } else {
        NaiveDate::from_ymd_opt(first.year(), first.month() + 1, 1)
    }
    .ok_or_else(invalid)?;
    Ok((first, next - Duration::days(1)))
}

impl<H: IolHttp, C: CredentialStore> Iol<'_, H, C> {
    /// Movimientos de caución de la cuenta en un mes, del más reciente al más viejo.
    pub fn repo_activities(&self, month: &str) -> Result<Vec<RepoActivityDto>, AppError> {
        let (start, end) = month_range(month)?;
        let activities: Vec<Activity> = self.get(&format!(
            "/broker/accounts/activities?start_date={start}&end_date={end}"
        ))?;
        let mut result: Vec<RepoActivityDto> = activities
            .into_iter()
            .filter_map(|activity| {
                let kind = repo_kind(&activity.activity_type)?;
                let currency = activity
                    .currency
                    .as_deref()
                    .and_then(currency_of)
                    .or_else(|| activity.account_type.as_deref().and_then(currency_of));
                let fee = |pick: fn(&Fees) -> Option<&RawValue>| {
                    money(activity.fees.as_ref().and_then(pick), currency)
                };
                Some(RepoActivityDto {
                    id: activity.id.get().trim_matches('"').to_owned(),
                    kind: kind.to_owned(),
                    net_amount: money(activity.net_amount.as_deref(), currency),
                    commission: fee(|fees| fees.commission.as_deref()),
                    vat: fee(|fees| fees.vat.as_deref()),
                    other: fee(|fees| fees.other.as_deref()),
                    status: status_label(activity.status.as_deref().unwrap_or_default()),
                    trade_date: day(activity.trade_date),
                    settlement_date: day(activity.settlement_date),
                })
            })
            .collect();
        result.sort_by(|left, right| right.trade_date.cmp(&left.trade_date));
        Ok(result)
    }
}

// ------------------------------------- Cauciones armadas con datos de IOL

/// Días que se buscan hacia adelante para encontrar el vencimiento.
const MAX_TERM_DAYS: i64 = 400;

/// Valores listos para el formulario de caución.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InvestmentDraftDto {
    pub month: String,
    pub currency_code: String,
    pub capital: String,
    pub tna: String,
    pub term_days: String,
    /// Costos reales informados por IOL.
    pub taxes: String,
}

/// Una caución colocada, armada con su colocación y su liquidación en IOL (D-057).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RepoCaucionDto {
    pub start_date: String,
    pub due_date: Option<String>,
    pub term_days: Option<u32>,
    pub capital: ExactMoneyDto,
    /// TNA deducida del interés: "24,00".
    pub tna: Option<String>,
    pub gross_interest: Option<ExactMoneyDto>,
    pub costs: Option<ExactMoneyDto>,
    pub net_interest: Option<ExactMoneyDto>,
    /// Nulo si todavía no se encontró la liquidación.
    pub draft: Option<InvestmentDraftDto>,
}

struct RepoLeg {
    collateral: bool,
    date: NaiveDate,
    currency: Currency,
    amount: Decimal,
    costs: Decimal,
}

fn decimal(raw: Option<&RawValue>) -> Option<Decimal> {
    Decimal::parse(number_text(raw?)?).ok()
}

fn repo_leg(activity: &Activity) -> Option<RepoLeg> {
    let collateral = match activity.activity_type.as_str() {
        "Collateral" => true,
        "Collateral Liquidation" => false,
        _ => return None,
    };
    if activity.status.as_deref() == Some("cancelled") {
        return None;
    }
    let date = NaiveDate::parse_from_str(&day(activity.trade_date.clone()), "%Y-%m-%d").ok()?;
    let currency = activity
        .currency
        .as_deref()
        .and_then(currency_of)
        .or_else(|| activity.account_type.as_deref().and_then(currency_of))?;
    let zero = Decimal::parse("0").ok()?;
    let fee = |pick: fn(&Fees) -> Option<&RawValue>| {
        activity
            .fees
            .as_ref()
            .and_then(|fees| decimal(pick(fees)))
            .unwrap_or(zero)
    };
    let costs = fee(|fees| fees.commission.as_deref())
        .checked_add(fee(|fees| fees.vat.as_deref()))?
        .checked_add(fee(|fees| fees.other.as_deref()))?;
    Some(RepoLeg {
        collateral,
        date,
        currency,
        amount: decimal(activity.net_amount.as_deref())?.abs(),
        costs,
    })
}

fn money_dto(value: Decimal, currency: Currency) -> Option<ExactMoneyDto> {
    value
        .to_money(currency)
        .ok()
        .map(|money| ExactMoneyDto::from(&money))
}

/// Empareja cada colocación con la primera liquidación posterior en la misma
/// moneda cuyo bruto supera el capital y da una TNA razonable.
fn pair_legs(
    legs: &[RepoLeg],
    month_start: NaiveDate,
    month_end: NaiveDate,
) -> Vec<RepoCaucionDto> {
    let mut used = vec![false; legs.len()];
    let mut order: Vec<usize> = (0..legs.len()).collect();
    order.sort_by_key(|&index| legs[index].date);
    let mut result = Vec::new();

    for &start_index in order.iter().filter(|&&index| legs[index].collateral) {
        let start = &legs[start_index];
        let found = order.iter().copied().find_map(|index| {
            let end = &legs[index];
            if used[index]
                || end.collateral
                || end.currency != start.currency
                || end.date <= start.date
            {
                return None;
            }
            let days = u32::try_from((end.date - start.date).num_days()).ok()?;
            let interest = end.amount.checked_sub(start.amount)?;
            let tna = implied_tna(start.amount, interest, days)?;
            (tna <= 100_000).then_some((index, days, interest, tna))
        });
        if let Some((index, ..)) = found {
            used[index] = true;
        }
        if start.date < month_start || start.date > month_end {
            continue;
        }

        let currency = start.currency;
        let mut caucion = RepoCaucionDto {
            start_date: start.date.to_string(),
            due_date: None,
            term_days: None,
            capital: match money_dto(start.amount, currency) {
                Some(capital) => capital,
                None => continue,
            },
            tna: None,
            gross_interest: None,
            costs: None,
            net_interest: None,
            draft: None,
        };
        if let Some((index, days, interest, tna)) = found {
            let end = &legs[index];
            let net = interest.checked_sub(end.costs);
            caucion.due_date = Some(end.date.to_string());
            caucion.term_days = Some(days);
            caucion.tna = Some(format_hundredths(tna));
            caucion.gross_interest = money_dto(interest, currency);
            caucion.costs = money_dto(end.costs, currency);
            caucion.net_interest = net.and_then(|net| money_dto(net, currency));
            caucion.draft = match (start.amount.to_form_text(), end.costs.to_form_text()) {
                (Ok(capital), Ok(taxes)) => Some(InvestmentDraftDto {
                    month: start.date.format("%Y-%m").to_string(),
                    currency_code: currency.code().to_owned(),
                    capital,
                    tna: format_hundredths(tna),
                    term_days: days.to_string(),
                    taxes,
                }),
                _ => None,
            };
        }
        result.push(caucion);
    }
    result.sort_by(|left, right| right.start_date.cmp(&left.start_date));
    result
}

impl<H: IolHttp, C: CredentialStore> Iol<'_, H, C> {
    /// Cauciones colocadoras que empezaron en el mes, con su vencimiento,
    /// TNA y costos reales según IOL.
    pub fn repo_cauciones(&self, month: &str) -> Result<Vec<RepoCaucionDto>, AppError> {
        let (start, end) = month_range(month)?;
        let until = end + Duration::days(MAX_TERM_DAYS);
        let activities: Vec<Activity> = self.get(&format!(
            "/broker/accounts/activities?start_date={start}&end_date={until}"
        ))?;
        let legs: Vec<RepoLeg> = activities.iter().filter_map(repo_leg).collect();
        Ok(pair_legs(&legs, start, end))
    }
}

// ----------------------------------------------------------- Aviso de tasa

const ALERT_ENABLED: &str = "iol_rate_alert_enabled";
const ALERT_THRESHOLD: &str = "iol_rate_alert_threshold";

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RateAlertDto {
    pub enabled: bool,
    /// TNA mínima con coma, "35,50"; vacía si nunca se configuró.
    pub threshold: String,
}

fn key(name: &str) -> SettingKey {
    SettingKey::parse(name).expect("setting key must be valid")
}

/// Aviso configurado: (activo, TNA mínima en centésimos).
pub fn rate_alert<R: SettingsRepository + ?Sized>(
    connection: &Connection,
    repository: &R,
) -> Result<(bool, Option<i128>), DomainError> {
    let enabled = repository
        .get(connection, &key(ALERT_ENABLED))?
        .is_some_and(|record| record.value() == "on");
    let threshold = repository
        .get(connection, &key(ALERT_THRESHOLD))?
        .and_then(|record| record.value().parse::<i128>().ok());
    Ok((enabled && threshold.is_some(), threshold))
}

pub fn get_rate_alert<R: SettingsRepository + ?Sized>(
    connection: &Connection,
    repository: &R,
) -> Result<RateAlertDto, DomainError> {
    let (enabled, threshold) = rate_alert(connection, repository)?;
    Ok(RateAlertDto {
        enabled,
        threshold: threshold.map(format_hundredths).unwrap_or_default(),
    })
}

pub fn set_rate_alert<R: SettingsRepository + ?Sized>(
    connection: &Connection,
    repository: &R,
    enabled: bool,
    threshold: &str,
) -> Result<RateAlertDto, DomainError> {
    let hundredths = parse_rate_input(threshold)?;
    repository.set(connection, &key(ALERT_THRESHOLD), &hundredths.to_string())?;
    repository.set(
        connection,
        &key(ALERT_ENABLED),
        if enabled { "on" } else { "off" },
    )?;
    get_rate_alert(connection, repository)
}

/// Marca las tasas de colocador que alcanzan la TNA mínima.
pub fn mark_alerts(rates: &mut [RepoRateDto], threshold: Option<i128>) {
    for rate in rates {
        rate.above_alert = match (threshold, rate.lender_rate.as_deref()) {
            (Some(threshold), Some(text)) => {
                rate_hundredths(&text.replace(',', ".")).is_ok_and(|value| value >= threshold)
            }
            _ => false,
        };
    }
}

/// Plazos que ya avisaron, para no repetir el aviso mientras la tasa siga arriba.
#[derive(Debug, Default)]
pub struct AlertMemory {
    notified: Mutex<BTreeSet<u32>>,
}

impl AlertMemory {
    /// Devuelve los plazos que acaban de superar la TNA mínima y recuerda los actuales.
    pub fn new_hits(&self, rates: &[RepoRateDto]) -> Vec<RepoRateDto> {
        let mut notified = self
            .notified
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let current: BTreeSet<u32> = rates
            .iter()
            .filter(|rate| rate.above_alert)
            .map(|rate| rate.term_days)
            .collect();
        let fresh = rates
            .iter()
            .filter(|rate| rate.above_alert && !notified.contains(&rate.term_days))
            .cloned()
            .collect();
        *notified = current;
        fresh
    }

    pub fn reset(&self) {
        self.notified
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clear();
    }
}

/// Texto de la notificación de Windows.
pub fn alert_message(hits: &[RepoRateDto], threshold: i128) -> (String, String) {
    let detail = hits
        .iter()
        .map(|rate| {
            let days = if rate.term_days == 1 {
                "1 día".to_owned()
            } else {
                format!("{} días", rate.term_days)
            };
            format!("{} % a {days}", rate.lender_rate.as_deref().unwrap_or("—"))
        })
        .collect::<Vec<_>>()
        .join(" · ");
    (
        format!("Caución: TNA de {} % o más", format_hundredths(threshold)),
        format!(
            "Colocador en InvertirOnline: {detail}. Es información de mercado, no una recomendación."
        ),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::iol::IolSession;
    use crate::application::iol::tests::{FakeHttp, FakeStore, data, token};
    use crate::infrastructure::database;
    use crate::infrastructure::settings_repository::SqliteSettingsRepository;

    fn connected<'a>(
        session: &'a IolSession,
        http: &'a FakeHttp,
        store: &'a FakeStore,
    ) -> Iol<'a, FakeHttp, FakeStore> {
        let iol = Iol {
            session,
            http,
            store,
        };
        iol.connect("usuario", "clave", false).unwrap();
        iol
    }

    fn today() -> NaiveDate {
        NaiveDate::from_ymd_opt(2026, 12, 14).unwrap()
    }

    #[test]
    fn lee_la_cartera_y_la_cotizacion_mep() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(
                200,
                &data(
                    r#"{"account":"x","currency":"USD","total_market_value":1520.75,"positions_count":2,"positions":[
                    {"instrument":{"symbol":"AL30","name":"Bono AL30","type":"bonos","currency":"ARS"},"quantity":1500,
                     "cost_basis":{"average_entry_price":61500.5},"market_value":{"current_price":62000},
                     "profit_loss":{"unrealized_pl":5.25,"unrealized_pl_percent":0.81},"portfolio_weight_percent":60.125},
                    {"instrument":{"symbol":"SPY","name":"CEDEAR SPY","type":"cedears","currency":"otra"},"quantity":3.5}]}"#,
                ),
            )
            .reply(
                200,
                &data(
                    r#"{"history":[{"date":"2026-12-11","exchange_rate":{"mep":1180.5,"ccl":1200}},
                                  {"date":"2026-12-12","exchange_rate":{"mep":1190.25,"ccl":1210}}]}"#,
                ),
            );
        let store = FakeStore::default();
        let iol = connected(&session, &http, &store);

        let portfolio = iol.portfolio("MEP", today()).unwrap();

        assert_eq!(portfolio.total.rounded_minor, "152075");
        assert_eq!(portfolio.total.currency_code, "USD");
        let bond = &portfolio.groups[0].positions[0];
        assert_eq!(portfolio.groups[0].label, "Bonos");
        assert_eq!(bond.trend.as_deref(), Some("gain"));
        assert_eq!(bond.quantity.as_deref(), Some("1.500"));
        assert_eq!(bond.price.as_ref().unwrap().currency_code, "ARS");
        assert_eq!(bond.average_cost.as_ref().unwrap().rounded_minor, "6150050");
        assert_eq!(bond.profit_loss.as_ref().unwrap().currency_code, "USD");
        assert_eq!(bond.profit_loss_percent.as_deref(), Some("0,81"));
        assert_eq!(bond.weight_percent.as_deref(), Some("60,13"));
        let unknown = &portfolio.groups[1].positions[0];
        assert_eq!(portfolio.groups[1].label, "CEDEARs");
        assert!(unknown.trend.is_none());
        assert!(unknown.price.is_none());
        assert_eq!(unknown.quantity.as_deref(), Some("3,5"));
        assert_eq!(portfolio.mep_rate.unwrap().rounded_minor, "119025");
        assert_eq!(portfolio.mep_date.as_deref(), Some("2026-12-12"));
        assert_eq!(
            http.calls.borrow()[1],
            "get:/broker/accounts/AR/positions?valuation_currency=MEP:a1"
        );
        assert_eq!(
            http.calls.borrow()[2],
            "get:/broker/accounts/AR/portfolio/history?start_date=2026-12-07&end_date=2026-12-14:a1"
        );
        assert_eq!(
            iol.portfolio("CCL", today()).unwrap_err().field.as_deref(),
            Some("valuation")
        );
    }

    #[test]
    fn agrupa_la_cartera_real_por_instrumento() {
        let session = IolSession::default();
        let position = |symbol: &str, kind: &str, pl: &str, weight: &str| {
            format!(
                r#"{{"instrument":{{"symbol":"{symbol}","name":"{symbol}","type":"{kind}","currency":"ARS"}},"quantity":1,"profit_loss":{{"unrealized_pl":{pl}}},"portfolio_weight_percent":{weight}}}"#
            )
        };
        let positions = [
            position("KO", "CEDEARS", "51880", "4.26"),
            position(
                "Colocadora en Pesos",
                "Caucion Colocadora",
                "44385.98",
                "82.27",
            ),
            position("NVDA", "CEDEARS", "-6815.45", "1.82"),
            position("AL30", "TIT. PUBLICOS", "12355.86", "7.61"),
            position("SPY", "CEDEARS", "26780", "4.04"),
        ]
        .join(",");
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(
                200,
                &data(&format!(
                    r#"{{"currency":"ARS","total_market_value":3093037.28,"positions":[{positions}]}}"#
                )),
            )
            .reply(
                200,
                &data(r#"{"history":[{"date":"2026-12-12","exchange_rate":{"mep":1190}}]}"#),
            );
        let store = FakeStore::default();
        let iol = connected(&session, &http, &store);

        let groups = iol.portfolio("ARS", today()).unwrap().groups;
        let summary: Vec<(&str, usize, &str, &str, &str, usize)> = groups
            .iter()
            .map(|group| {
                (
                    group.label.as_str(),
                    group.color,
                    group.weight_percent.as_str(),
                    group.arc_start.as_str(),
                    group.arc_length.as_str(),
                    group.positions.len(),
                )
            })
            .collect();
        assert_eq!(
            summary,
            vec![
                ("Cauciones", 0, "82,27", "0.00", "81.67", 1),
                ("CEDEARs", 1, "10,12", "82.27", "9.52", 3),
                ("Bonos", 2, "7,61", "92.39", "7.01", 1),
            ]
        );
        let nvda = &groups[1].positions[1];
        assert_eq!(nvda.symbol, "NVDA");
        assert_eq!(nvda.trend.as_deref(), Some("loss"));
        assert_eq!(groups[1].positions[0].trend.as_deref(), Some("gain"));
    }

    #[test]
    fn junta_los_grupos_que_sobran_en_otros() {
        let positions: Vec<PositionDto> = (0..10)
            .map(|index| PositionDto {
                symbol: format!("S{index}"),
                name: String::new(),
                kind: format!("Tipo {index}"),
                quantity: None,
                price: None,
                average_cost: None,
                profit_loss: None,
                profit_loss_percent: None,
                weight_percent: None,
                trend: None,
                weight: Decimal::parse(&format!("{}", 10 - index)).ok(),
            })
            .collect();
        let groups = group_positions(positions);
        assert_eq!(groups.len(), MAX_GROUPS);
        let other = groups.last().unwrap();
        assert_eq!(other.label, "Otros");
        assert_eq!(other.color, 7);
        assert_eq!(other.weight_percent, "6,00");
        assert_eq!(other.positions.len(), 3);
        assert_eq!(group_label("Fondos Comunes de Inversión"), "Fondos comunes");
        assert_eq!(group_label(""), "Otros");
    }

    #[test]
    fn la_cartera_se_muestra_aunque_falle_la_cotizacion() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(
                200,
                &data(r#"{"currency":"ARS","total_market_value":0,"positions":[]}"#),
            )
            .reply(500, "{}")
            .reply(500, "{}");
        let store = FakeStore::default();
        let iol = connected(&session, &http, &store);

        let portfolio = iol.portfolio("ARS", today()).unwrap();
        assert!(portfolio.groups.is_empty());
        assert!(portfolio.mep_rate.is_none());
        assert!(!portfolio.mep_implied);
    }

    #[test]
    fn sin_historial_usa_la_cotizacion_implicita_de_iol() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(
                200,
                &data(r#"{"currency":"ARS","total_market_value":3094022.08,"positions":[]}"#),
            )
            .reply(200, &data(r#"{"history":[]}"#))
            .reply(
                200,
                &data(r#"{"currency":"USD","total_market_value":2600,"positions":[]}"#),
            );
        let store = FakeStore::default();
        let iol = connected(&session, &http, &store);

        let portfolio = iol.portfolio("ARS", today()).unwrap();
        assert_eq!(portfolio.mep_rate.unwrap().rounded_minor, "119001");
        assert!(portfolio.mep_implied);
        assert!(portfolio.mep_date.is_none());
        assert_eq!(
            http.calls.borrow()[3],
            "get:/broker/accounts/AR/positions?valuation_currency=MEP:a1"
        );
    }

    #[test]
    fn filtra_las_operaciones_de_caucion_del_mes() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(
                200,
                &data(
                    r#"[{"account_type":"CI AR$","activity_type":"Collateral","activity_type_id":1,"currency":"ARS",
                         "fees":{"commission":10.5,"other":1,"vat":2.2},"id":"A1","net_amount":-100000,"price":0,"qty":0,
                         "settlement_date":"2026-12-02","status":"completed","ticket_id":"t","trade_date":"2026-12-01"},
                        {"account_type":"CI AR$","activity_type":"Deposit","activity_type_id":2,"currency":"ARS",
                         "fees":{"commission":0,"other":0,"vat":0},"id":"A2","net_amount":5000,"price":0,"qty":0,
                         "settlement_date":"2026-12-03","status":"completed","ticket_id":"t","trade_date":"2026-12-03"},
                        {"account_type":"CI AR$","activity_type":"Collateral Liquidation","activity_type_id":3,"currency":"ARS",
                         "fees":{"commission":0,"other":0,"vat":0},"id":7,"net_amount":100250.75,"price":0,"qty":0,
                         "settlement_date":"2026-12-09","status":"pending","ticket_id":"t","trade_date":"2026-12-08T00:00:00"}]"#,
                ),
            );
        let store = FakeStore::default();
        let iol = connected(&session, &http, &store);

        let activities = iol.repo_activities("2026-12").unwrap();

        assert_eq!(activities.len(), 2);
        assert_eq!(activities[0].kind, "Liquidación");
        assert_eq!(activities[0].id, "7");
        assert_eq!(activities[0].trade_date, "2026-12-08");
        assert_eq!(activities[0].status, "Pendiente");
        assert_eq!(activities[1].kind, "Colocación");
        assert_eq!(
            activities[1].net_amount.as_ref().unwrap().rounded_minor,
            "-10000000"
        );
        assert_eq!(
            activities[1].commission.as_ref().unwrap().rounded_minor,
            "1050"
        );
        assert_eq!(
            http.calls.borrow()[1],
            "get:/broker/accounts/activities?start_date=2026-12-01&end_date=2026-12-31:a1"
        );
        for month in ["2026-13", "2026-1", "x&y=/orders", ""] {
            assert_eq!(
                iol.repo_activities(month).unwrap_err().field.as_deref(),
                Some("month"),
                "{month}"
            );
        }
    }

    /// Actividades reales de la cuenta del usuario (noviembre 2026 a enero 2027).
    const REAL_ACTIVITIES: &str = r#"[
        {"account_type":"CI AR$","activity_type":"Collateral Liquidation","activity_type_id":3,"currency":"ARS","fees":{"commission":3590.14,"other":440.44,"vat":753.93},"id":"L0","net_amount":2645076.16,"price":0,"qty":0,"settlement_date":"2026-11-05","status":"completed","ticket_id":"t","trade_date":"2026-11-05"},
        {"account_type":"CI AR$","activity_type":"Collateral","activity_type_id":1,"currency":"ARS","fees":{"commission":0,"other":0,"vat":0},"id":"C1","net_amount":-2500000,"price":0,"qty":0,"settlement_date":"2026-11-05","status":"completed","ticket_id":"t","trade_date":"2026-11-05"},
        {"account_type":"CI AR$","activity_type":"Collateral Liquidation","activity_type_id":3,"currency":"ARS","fees":{"commission":4191.78,"other":514.25,"vat":880.27},"id":"L1","net_amount":2555890.41,"price":0,"qty":0,"settlement_date":"2026-12-09","status":"completed","ticket_id":"t","trade_date":"2026-12-09"},
        {"account_type":"CI AR$","activity_type":"Collateral","activity_type_id":1,"currency":"ARS","fees":{"commission":0,"other":0,"vat":0},"id":"C2","net_amount":-2500000,"price":0,"qty":0,"settlement_date":"2026-12-09","status":"completed","ticket_id":"t","trade_date":"2026-12-09"},
        {"account_type":"CI AR$","activity_type":"Collateral Liquidation","activity_type_id":3,"currency":"ARS","fees":{"commission":3698.63,"other":453.75,"vat":776.71},"id":"L2","net_amount":2549315.07,"price":0,"qty":0,"settlement_date":"2027-01-08","status":"completed","ticket_id":"t","trade_date":"2027-01-08"}
    ]"#;

    #[test]
    fn arma_las_cauciones_reales_con_tna_y_costos() {
        let session = IolSession::default();
        let http = FakeHttp::default()
            .reply(200, &token("a1", 900))
            .reply(200, &data(REAL_ACTIVITIES))
            .reply(200, &data(REAL_ACTIVITIES));
        let store = FakeStore::default();
        let iol = connected(&session, &http, &store);

        let december = iol.repo_cauciones("2026-12").unwrap();
        assert_eq!(december.len(), 1);
        let caucion = &december[0];
        assert_eq!(caucion.start_date, "2026-12-09");
        assert_eq!(caucion.due_date.as_deref(), Some("2027-01-08"));
        assert_eq!(caucion.term_days, Some(30));
        assert_eq!(caucion.tna.as_deref(), Some("24,00"));
        assert_eq!(
            caucion.gross_interest.as_ref().unwrap().rounded_minor,
            "4931507"
        );
        assert_eq!(caucion.costs.as_ref().unwrap().rounded_minor, "492909");
        assert_eq!(
            caucion.net_interest.as_ref().unwrap().rounded_minor,
            "4438598"
        );
        assert_eq!(
            caucion.draft,
            Some(InvestmentDraftDto {
                month: "2026-12".into(),
                currency_code: "ARS".into(),
                capital: "2500000,00".into(),
                tna: "24,00".into(),
                term_days: "30".into(),
                taxes: "4929,09".into(),
            })
        );
        assert_eq!(
            http.calls.borrow()[1],
            "get:/broker/accounts/activities?start_date=2026-12-01&end_date=2028-02-04:a1"
        );

        let november = iol.repo_cauciones("2026-11").unwrap();
        assert_eq!(november.len(), 1);
        assert_eq!(november[0].term_days, Some(34));
        assert_eq!(november[0].tna.as_deref(), Some("24,00"));
        assert_eq!(november[0].draft.as_ref().unwrap().taxes, "5586,30");
    }

    #[test]
    fn una_caucion_sin_liquidacion_queda_sin_borrador() {
        let session = IolSession::default();
        let http = FakeHttp::default().reply(200, &token("a1", 900)).reply(
            200,
            &data(
                r#"[{"account_type":"CI AR$","activity_type":"Collateral","activity_type_id":1,"currency":"ARS","fees":{"commission":0,"other":0,"vat":0},"id":"C","net_amount":-1000,"price":0,"qty":0,"settlement_date":"2026-12-09","status":"completed","ticket_id":"t","trade_date":"2026-12-09"}]"#,
            ),
        );
        let store = FakeStore::default();
        let iol = connected(&session, &http, &store);

        let cauciones = iol.repo_cauciones("2026-12").unwrap();
        assert_eq!(cauciones.len(), 1);
        assert!(cauciones[0].draft.is_none());
        assert!(cauciones[0].tna.is_none());
    }

    #[test]
    fn calcula_el_rango_de_cada_mes() {
        assert_eq!(
            month_range("2026-02").unwrap().1,
            NaiveDate::from_ymd_opt(2026, 2, 28).unwrap()
        );
        assert_eq!(
            month_range("2026-12").unwrap().1,
            NaiveDate::from_ymd_opt(2026, 12, 31).unwrap()
        );
    }

    #[test]
    fn guarda_el_aviso_de_tasa() {
        let directory = tempfile::tempdir().unwrap();
        let connection = database::open(&database::resolve_path(directory.path())).unwrap();
        let repository = SqliteSettingsRepository;

        assert_eq!(
            get_rate_alert(&connection, &repository).unwrap(),
            RateAlertDto {
                enabled: false,
                threshold: String::new()
            }
        );
        assert!(set_rate_alert(&connection, &repository, true, "abc").is_err());
        assert_eq!(
            set_rate_alert(&connection, &repository, true, "35,5").unwrap(),
            RateAlertDto {
                enabled: true,
                threshold: "35,50".into()
            }
        );
        assert_eq!(
            rate_alert(&connection, &repository).unwrap(),
            (true, Some(3550))
        );
    }

    fn rate(term_days: u32, lender: Option<&str>) -> RepoRateDto {
        RepoRateDto {
            term_days,
            due_date: String::new(),
            lender_rate: lender.map(str::to_owned),
            borrower_rate: None,
            above_alert: false,
        }
    }

    #[test]
    fn avisa_una_sola_vez_cuando_la_tasa_supera_el_minimo() {
        let memory = AlertMemory::default();
        let mut rates = vec![
            rate(1, Some("35,49")),
            rate(3, Some("35,50")),
            rate(7, None),
        ];
        mark_alerts(&mut rates, Some(3550));
        assert_eq!(
            rates
                .iter()
                .map(|rate| rate.above_alert)
                .collect::<Vec<_>>(),
            [false, true, false]
        );

        assert_eq!(memory.new_hits(&rates).len(), 1);
        assert!(
            memory.new_hits(&rates).is_empty(),
            "no repite mientras sigue arriba"
        );

        let mut lower = vec![rate(3, Some("30,00"))];
        mark_alerts(&mut lower, Some(3550));
        assert!(memory.new_hits(&lower).is_empty());
        assert_eq!(
            memory.new_hits(&rates).len(),
            1,
            "vuelve a avisar si sube otra vez"
        );

        let (title, body) = alert_message(&memory_hits(&rates), 3550);
        assert_eq!(title, "Caución: TNA de 35,50 % o más");
        assert!(body.contains("35,50 % a 3 días"));

        mark_alerts(&mut rates, None);
        assert!(rates.iter().all(|rate| !rate.above_alert));
    }

    fn memory_hits(rates: &[RepoRateDto]) -> Vec<RepoRateDto> {
        rates
            .iter()
            .filter(|rate| rate.above_alert)
            .cloned()
            .collect()
    }
}
