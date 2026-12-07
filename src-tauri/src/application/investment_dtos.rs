use chrono::{DateTime, SecondsFormat, Utc};
use serde::{Deserialize, Serialize};

use crate::application::investment_queries::{
    InvestmentDerived, InvestmentDetails, InvestmentPreview, MonthResult, MonthlySummary,
};
use crate::application::investment_repository::{CurrentFeeRates, InvestmentId, InvestmentRecord};
use crate::application::investment_use_cases::{CreateInvestmentInput, UpdateInvestmentInput};
use crate::application::service_dtos::{ExactMoneyDto, MoneyDto, ServiceTotalsDto};
use crate::domain::calculations::Coverage;
use crate::domain::error::DomainError;
use crate::domain::fee_rates::{FeeRates, format_percent};
use crate::domain::money::Currency;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "outcome", rename_all = "snake_case")]
pub enum CoverageOutcomeDto {
    Covered,
    Deficit { amount: ExactMoneyDto },
    IncompatibleCurrencies,
    ZeroExpenses,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InvestmentRecordDto {
    pub id: String,
    pub month: String,
    pub currency_code: String,
    pub capital: MoneyDto,
    pub tna: String,
    pub term_days: u32,
    /// Costo real cargado a mano; nulo cuando se calcula con las tarifas.
    pub taxes: Option<MoneyDto>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InvestmentDerivedDto {
    pub monthly_expenses: ExactMoneyDto,
    pub gross_yield: ExactMoneyDto,
    pub costs: ExactMoneyDto,
    pub net_yield: ExactMoneyDto,
    pub coverage: CoverageOutcomeDto,
}

/// Porcentajes como texto: "1,80", "0,045".
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FeeRatesDto {
    pub commission: String,
    pub market_fee: String,
    pub vat: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentFeeRatesDto {
    pub rates: FeeRatesDto,
    pub verified: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CostBreakdownDto {
    pub rates: FeeRatesDto,
    pub commission: ExactMoneyDto,
    pub commission_vat: ExactMoneyDto,
    pub market_fee: ExactMoneyDto,
    pub market_fee_vat: ExactMoneyDto,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InvestmentPreviewDto {
    pub gross_yield: ExactMoneyDto,
    /// Nulo cuando el costo se cargó a mano.
    pub breakdown: Option<CostBreakdownDto>,
    pub costs: ExactMoneyDto,
    pub net_yield: ExactMoneyDto,
    pub total_received: ExactMoneyDto,
    /// Nula cuando el capital o el plazo son cero.
    pub net_tna: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InvestmentSummaryDto {
    pub record: InvestmentRecordDto,
    pub derived: InvestmentDerivedDto,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthlySummaryDto {
    pub month: String,
    pub service_totals: ServiceTotalsDto,
    pub investments: Vec<InvestmentSummaryDto>,
}

/// Cauciones en pesos de un mes frente a los gastos (D-044).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthResultDto {
    pub net_yield: ExactMoneyDto,
    pub coverage: CoverageOutcomeDto,
    pub balance: Option<ExactMoneyDto>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnnualMonthSummaryDto {
    pub month: String,
    pub result: Option<MonthResultDto>,
    pub investments: Vec<InvestmentSummaryDto>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnnualSummaryDto {
    pub year: String,
    pub service_totals: ServiceTotalsDto,
    /// TNA ponderada por capital; nula sin cauciones en pesos.
    pub average_tna: Option<String>,
    pub months: Vec<AnnualMonthSummaryDto>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "outcome", rename_all = "camelCase")]
pub enum ExportAnnualSummaryResultDto {
    Exported { path: String },
    Cancelled,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateInvestmentInputDto {
    pub month: String,
    pub currency_code: String,
    pub capital: String,
    pub tna: String,
    pub term_days: String,
    pub taxes: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInvestmentInputDto {
    pub capital: String,
    pub tna: String,
    pub term_days: String,
    pub taxes: Option<String>,
}

/// Detecta la presencia del campo con cualquier valor, incluido `null` (D-037).
fn field_is_present<'de, D>(deserializer: D) -> Result<bool, D::Error>
where
    D: serde::Deserializer<'de>,
{
    serde::de::IgnoredAny::deserialize(deserializer).map(|_| true)
}

impl<'de> Deserialize<'de> for UpdateInvestmentInputDto {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        #[derive(Deserialize)]
        #[serde(deny_unknown_fields)]
        #[serde(rename_all = "camelCase")]
        struct RawUpdateInvestmentInputDto {
            #[serde(default, deserialize_with = "field_is_present")]
            month: bool,
            capital: Option<String>,
            tna: Option<String>,
            term_days: Option<String>,
            taxes: Option<String>,
        }

        let raw = RawUpdateInvestmentInputDto::deserialize(deserializer)?;
        if raw.month {
            return Err(serde::de::Error::custom(
                "El mes de la inversión no puede modificarse.",
            ));
        }

        Ok(Self {
            capital: raw
                .capital
                .ok_or_else(|| serde::de::Error::missing_field("capital"))?,
            tna: raw
                .tna
                .ok_or_else(|| serde::de::Error::missing_field("tna"))?,
            term_days: raw
                .term_days
                .ok_or_else(|| serde::de::Error::missing_field("termDays"))?,
            taxes: raw.taxes,
        })
    }
}

impl From<&Coverage> for CoverageOutcomeDto {
    fn from(value: &Coverage) -> Self {
        match value {
            Coverage::Covered => Self::Covered,
            Coverage::Deficit { amount } => Self::Deficit {
                amount: ExactMoneyDto::from(amount),
            },
            Coverage::IncompatibleCurrencies => Self::IncompatibleCurrencies,
            Coverage::ZeroExpenses => Self::ZeroExpenses,
        }
    }
}

impl TryFrom<&InvestmentRecord> for InvestmentRecordDto {
    type Error = DomainError;

    fn try_from(value: &InvestmentRecord) -> Result<Self, Self::Error> {
        let investment = value.investment();

        Ok(Self {
            id: value.id().to_string(),
            month: investment.month().code(),
            currency_code: investment.currency().code().to_owned(),
            capital: MoneyDto::from(investment.capital()),
            tna: format_tna(investment.tna_basis_points()),
            term_days: investment.term_days(),
            taxes: investment.costs().manual_amount().map(MoneyDto::from),
            created_at: format_timestamp(value.created_at()),
            updated_at: format_timestamp(value.updated_at()),
        })
    }
}

impl From<&InvestmentDerived> for InvestmentDerivedDto {
    fn from(value: &InvestmentDerived) -> Self {
        Self {
            monthly_expenses: ExactMoneyDto::from(&value.monthly_expenses),
            gross_yield: ExactMoneyDto::from(&value.gross_yield),
            costs: ExactMoneyDto::from(&value.costs),
            net_yield: ExactMoneyDto::from(&value.net_yield),
            coverage: CoverageOutcomeDto::from(&value.coverage),
        }
    }
}

impl From<FeeRates> for FeeRatesDto {
    fn from(value: FeeRates) -> Self {
        Self {
            commission: format_percent(value.commission_ppm()),
            market_fee: format_percent(value.market_fee_ppm()),
            vat: format_percent(value.vat_ppm()),
        }
    }
}

impl TryFrom<FeeRatesDto> for FeeRates {
    type Error = DomainError;

    fn try_from(value: FeeRatesDto) -> Result<Self, Self::Error> {
        Self::parse(&value.commission, &value.market_fee, &value.vat)
    }
}

impl From<CurrentFeeRates> for CurrentFeeRatesDto {
    fn from(value: CurrentFeeRates) -> Self {
        Self {
            rates: value.rates.into(),
            verified: value.verified,
        }
    }
}

impl From<&InvestmentPreview> for InvestmentPreviewDto {
    fn from(value: &InvestmentPreview) -> Self {
        let result = &value.result;
        let rates = value.investment.costs().rates();

        Self {
            gross_yield: ExactMoneyDto::from(&result.gross_yield),
            breakdown: result
                .breakdown
                .as_ref()
                .zip(rates)
                .map(|(breakdown, rates)| CostBreakdownDto {
                    rates: rates.into(),
                    commission: ExactMoneyDto::from(&breakdown.commission),
                    commission_vat: ExactMoneyDto::from(&breakdown.commission_vat),
                    market_fee: ExactMoneyDto::from(&breakdown.market_fee),
                    market_fee_vat: ExactMoneyDto::from(&breakdown.market_fee_vat),
                }),
            costs: ExactMoneyDto::from(&result.costs),
            net_yield: ExactMoneyDto::from(&result.net_yield),
            total_received: ExactMoneyDto::from(&value.total_received),
            net_tna: value.net_tna_basis_points.map(format_signed_tna),
        }
    }
}

impl TryFrom<&InvestmentDetails> for InvestmentSummaryDto {
    type Error = DomainError;

    fn try_from(value: &InvestmentDetails) -> Result<Self, Self::Error> {
        Ok(Self {
            record: InvestmentRecordDto::try_from(&value.record)?,
            derived: InvestmentDerivedDto::from(&value.derived),
        })
    }
}

impl TryFrom<&MonthlySummary> for MonthlySummaryDto {
    type Error = DomainError;

    fn try_from(value: &MonthlySummary) -> Result<Self, Self::Error> {
        Ok(Self {
            month: value.month().code(),
            service_totals: ServiceTotalsDto::try_from(value.service_totals())?,
            investments: value
                .investments()
                .iter()
                .map(InvestmentSummaryDto::try_from)
                .collect::<Result<Vec<_>, _>>()?,
        })
    }
}

impl From<&MonthResult> for MonthResultDto {
    fn from(value: &MonthResult) -> Self {
        Self {
            net_yield: ExactMoneyDto::from(&value.net_yield),
            coverage: CoverageOutcomeDto::from(&value.coverage),
            balance: value.balance.as_ref().map(ExactMoneyDto::from),
        }
    }
}

impl TryFrom<&crate::application::investment_queries::AnnualSummary> for AnnualSummaryDto {
    type Error = DomainError;

    fn try_from(
        value: &crate::application::investment_queries::AnnualSummary,
    ) -> Result<Self, Self::Error> {
        let year = value.year().start_month().code();
        let year = year[..4].to_owned();
        Ok(Self {
            year,
            service_totals: ServiceTotalsDto::try_from(value.service_totals())?,
            average_tna: value.average_tna_basis_points()?.map(format_tna),
            months: value
                .months()
                .iter()
                .map(|month| {
                    Ok(AnnualMonthSummaryDto {
                        month: month.month().code(),
                        result: value
                            .month_result(month)?
                            .as_ref()
                            .map(MonthResultDto::from),
                        investments: month
                            .investments()
                            .iter()
                            .map(InvestmentSummaryDto::try_from)
                            .collect::<Result<Vec<_>, _>>()?,
                    })
                })
                .collect::<Result<Vec<_>, DomainError>>()?,
        })
    }
}

impl TryFrom<CreateInvestmentInputDto> for CreateInvestmentInput {
    type Error = DomainError;

    fn try_from(value: CreateInvestmentInputDto) -> Result<Self, Self::Error> {
        let currency = parse_currency_code(&value.currency_code)?;

        Ok(Self {
            month: value.month,
            currency,
            capital: value.capital,
            tna: value.tna,
            term_days: value.term_days,
            taxes: value.taxes,
        })
    }
}

impl TryFrom<UpdateInvestmentInputDto> for UpdateInvestmentInput {
    type Error = DomainError;

    fn try_from(value: UpdateInvestmentInputDto) -> Result<Self, Self::Error> {
        Ok(Self {
            capital: value.capital,
            tna: value.tna,
            term_days: value.term_days,
            taxes: value.taxes,
        })
    }
}

pub fn parse_investment_id(value: &str) -> Result<InvestmentId, DomainError> {
    InvestmentId::parse(value).ok_or_else(|| {
        DomainError::validation("id", "El identificador de la inversión no es válido.")
    })
}

pub fn parse_currency_code(value: &str) -> Result<Currency, DomainError> {
    Currency::from_code(value)
        .ok_or_else(|| DomainError::validation("currencyCode", "La moneda debe ser ARS o USD."))
}

fn format_signed_tna(basis_points: i128) -> String {
    let sign = if basis_points < 0 { "-" } else { "" };
    let absolute = basis_points.unsigned_abs();

    format!("{sign}{},{:02}", absolute / 100, absolute % 100)
}

fn format_tna(basis_points: u64) -> String {
    format!("{},{:02}", basis_points / 100, basis_points % 100)
}

fn format_timestamp(value: DateTime<Utc>) -> String {
    value.to_rfc3339_opts(SecondsFormat::Millis, true)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::application::investment_repository::InvestmentRepository;
    use crate::domain::investment::Investment;
    use crate::domain::money::{ExactMoney, Money};
    use crate::infrastructure::database;
    use crate::infrastructure::investment_repository::SqliteInvestmentRepository;

    const REPOSITORY: SqliteInvestmentRepository = SqliteInvestmentRepository;

    #[test]
    fn serializa_registro_en_camel_case_con_importes_y_tna_como_cadenas() {
        let connection = database::open_in_memory().unwrap();
        let investment = Investment::new_with_currency(
            "2026-03",
            "1000000,00",
            Currency::Usd,
            "25,50",
            "30",
            "500,00",
        )
        .unwrap();
        let record = REPOSITORY.insert(&connection, &investment).unwrap();

        let dto = InvestmentRecordDto::try_from(&record).unwrap();

        assert_eq!(
            serde_json::to_value(&dto).unwrap(),
            json!({
                "id": record.id().to_string(),
                "month": "2026-03",
                "currencyCode": "USD",
                "capital": {
                    "minorUnits": "100000000",
                    "currencyCode": "USD"
                },
                "tna": "25,50",
                "termDays": 30,
                "taxes": {
                    "minorUnits": "50000",
                    "currencyCode": "USD"
                },
                "createdAt": record.created_at().to_rfc3339_opts(SecondsFormat::Millis, true),
                "updatedAt": record.updated_at().to_rfc3339_opts(SecondsFormat::Millis, true)
            })
        );
    }

    #[test]
    fn deserializa_entrada_de_alta_en_camel_case() {
        let dto: CreateInvestmentInputDto = serde_json::from_value(json!({
            "month": "2026-03",
            "currencyCode": "USD",
            "capital": "1000.00",
            "tna": "25.50",
            "termDays": "15",
            "taxes": "0.00"
        }))
        .unwrap();

        let input = CreateInvestmentInput::try_from(dto).unwrap();

        assert_eq!(input.month, "2026-03");
        assert_eq!(input.currency, Currency::Usd);
        assert_eq!(input.capital, "1000.00");
        assert_eq!(input.tna, "25.50");
        assert_eq!(input.term_days, "15");
        assert_eq!(input.taxes.as_deref(), Some("0.00"));
    }

    #[test]
    fn convierte_update_dto_sin_month_a_input() {
        let dto: UpdateInvestmentInputDto = serde_json::from_value(json!({
            "capital": "1000.00",
            "tna": "25.50",
            "termDays": "15",
            "taxes": "0.00"
        }))
        .unwrap();

        let input = UpdateInvestmentInput::try_from(dto).unwrap();
        assert_eq!(input.capital, "1000.00");
        assert_eq!(input.tna, "25.50");
        assert_eq!(input.term_days, "15");
        assert_eq!(input.taxes.as_deref(), Some("0.00"));
    }

    #[test]
    fn rechaza_month_en_payload_de_actualizacion() {
        let error = serde_json::from_value::<UpdateInvestmentInputDto>(json!({
            "month": "2026-04",
            "capital": "1000.00",
            "tna": "25.50",
            "termDays": "15",
            "taxes": "0.00"
        }))
        .unwrap_err()
        .to_string();

        assert!(error.contains("El mes de la inversión no puede modificarse."));
    }

    #[test]
    fn rechaza_month_igual_en_payload_de_actualizacion() {
        let error = serde_json::from_value::<UpdateInvestmentInputDto>(json!({
            "month": "2026-03",
            "capital": "1000.00",
            "tna": "25.50",
            "termDays": "15",
            "taxes": "0.00"
        }))
        .unwrap_err()
        .to_string();

        assert!(error.contains("El mes de la inversión no puede modificarse."));
    }

    #[test]
    fn rechaza_month_null_o_de_otro_tipo_en_payload_de_actualizacion() {
        for month in [json!(null), json!(""), json!(3), json!({})] {
            let error = serde_json::from_value::<UpdateInvestmentInputDto>(json!({
                "month": month,
                "capital": "1000.00",
                "tna": "25.50",
                "termDays": "15",
                "taxes": "0.00"
            }))
            .unwrap_err()
            .to_string();

            assert!(error.contains("El mes de la inversión no puede modificarse."));
        }
    }

    #[test]
    fn rechaza_campo_desconocido_en_payload_de_actualizacion() {
        let result = serde_json::from_value::<UpdateInvestmentInputDto>(json!({
            "capital": "1000.00",
            "tna": "25.50",
            "termDays": "15",
            "taxes": "0.00",
            "currencyCode": "USD"
        }));

        assert!(result.is_err());
    }
    #[test]
    fn rechaza_moneda_no_admitida_con_campo_currency_code() {
        let dto = CreateInvestmentInputDto {
            month: "2026-03".to_owned(),
            currency_code: "EUR".to_owned(),
            capital: "100,00".to_owned(),
            tna: "25".to_owned(),
            term_days: "30".to_owned(),
            taxes: Some("0".to_owned()),
        };

        let error = CreateInvestmentInput::try_from(dto).unwrap_err();

        assert!(matches!(
            error,
            DomainError::Validation {
                field: "currencyCode",
                ..
            }
        ));
    }

    #[test]
    fn serializa_derivados_con_un_solo_resultado() {
        let ars = Currency::Ars;
        let derived = InvestmentDerived {
            monthly_expenses: ExactMoney::from_money(Money::from_minor_units(10_000, ars)),
            gross_yield: ExactMoney::from_money(Money::from_minor_units(36_500, ars)),
            costs: ExactMoney::from_money(Money::from_minor_units(6_500, ars)),
            net_yield: ExactMoney::from_money(Money::from_minor_units(30_000, ars)),
            coverage: Coverage::Deficit {
                amount: ExactMoney::from_money(Money::from_minor_units(20_000, ars)),
            },
        };

        let dto = InvestmentDerivedDto::from(&derived);

        assert_eq!(
            serde_json::to_value(&dto).unwrap(),
            json!({
                "monthlyExpenses": {
                    "numeratorMinor": "10000",
                    "denominator": "1",
                    "roundedMinor": "10000",
                    "currencyCode": "ARS"
                },
                "grossYield": {
                    "numeratorMinor": "36500",
                    "denominator": "1",
                    "roundedMinor": "36500",
                    "currencyCode": "ARS"
                },
                "costs": {
                    "numeratorMinor": "6500",
                    "denominator": "1",
                    "roundedMinor": "6500",
                    "currencyCode": "ARS"
                },
                "netYield": {
                    "numeratorMinor": "30000",
                    "denominator": "1",
                    "roundedMinor": "30000",
                    "currencyCode": "ARS"
                },
                "coverage": {
                    "outcome": "deficit",
                    "amount": {
                    "numeratorMinor": "20000",
                    "denominator": "1",
                    "roundedMinor": "20000",
                    "currencyCode": "ARS"
                }
                }
            })
        );
    }

    #[test]
    fn serializa_estados_de_cobertura_sin_veredicto() {
        assert_eq!(
            serde_json::to_value(CoverageOutcomeDto::IncompatibleCurrencies).unwrap(),
            json!({ "outcome": "incompatible_currencies" })
        );
        assert_eq!(
            serde_json::to_value(CoverageOutcomeDto::ZeroExpenses).unwrap(),
            json!({ "outcome": "zero_expenses" })
        );
        assert_eq!(
            CoverageOutcomeDto::from(&Coverage::IncompatibleCurrencies),
            CoverageOutcomeDto::IncompatibleCurrencies
        );
        assert_eq!(
            CoverageOutcomeDto::from(&Coverage::ZeroExpenses),
            CoverageOutcomeDto::ZeroExpenses
        );
    }

    #[test]
    fn identificador_malformado_devuelve_validacion_con_campo_id() {
        let error = parse_investment_id("no-uuid").unwrap_err();

        assert!(matches!(error, DomainError::Validation { field: "id", .. }));
    }
}
