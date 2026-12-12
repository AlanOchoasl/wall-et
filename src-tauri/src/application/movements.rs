use std::collections::BTreeMap;

use rusqlite::Connection;
use serde::{Deserialize, Serialize};

use crate::application::error::AppError;
use crate::application::investment_queries;
use crate::application::service_dtos::{ExactMoneyDto, MoneyDto};
use crate::domain::error::DomainError;
use crate::domain::investment::Month;
use crate::domain::money::{Currency, ExactMoney};
use crate::domain::movement::{self, Flow, MovementData, MovementInput};
use crate::infrastructure::investment_repository::SqliteInvestmentRepository;
use crate::infrastructure::movement_repository::{self, MovementRecord};
use crate::infrastructure::service_repository::SqliteServiceRepository;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MovementInputDto {
    pub kind: String,
    pub amount: String,
    pub currency_code: String,
    pub date: String,
    pub category: Option<String>,
    pub description: Option<String>,
    pub card_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MovementDto {
    pub id: String,
    pub kind: &'static str,
    pub amount: MoneyDto,
    pub date: String,
    pub category: Option<String>,
    pub description: Option<String>,
    pub card_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FlowDto {
    pub income: MoneyDto,
    pub expense: MoneyDto,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FlowsDto {
    pub ars: FlowDto,
    pub usd: FlowDto,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthResultDto {
    pub investments: ExactMoneyDto,
    pub services: ExactMoneyDto,
    pub total: ExactMoneyDto,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CardFlowsDto {
    pub card_id: String,
    pub flows: FlowsDto,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MovementMonthDto {
    pub month: String,
    pub movements: Vec<MovementDto>,
    pub totals: FlowsDto,
    /// En pesos (D-052).
    pub result: MonthResultDto,
    pub cards: Vec<CardFlowsDto>,
    pub categories: Vec<String>,
}

#[derive(Debug, Clone, Copy)]
struct Flows {
    ars: Flow,
    usd: Flow,
}

impl Flows {
    const fn zero() -> Self {
        Self {
            ars: Flow::zero(Currency::Ars),
            usd: Flow::zero(Currency::Usd),
        }
    }

    fn add(&mut self, data: &MovementData) -> Result<(), DomainError> {
        match data.amount.currency() {
            Currency::Ars => self.ars.add(data.kind, &data.amount),
            Currency::Usd => self.usd.add(data.kind, &data.amount),
        }
    }

    fn to_dto(self) -> FlowsDto {
        let flow = |flow: Flow| FlowDto {
            income: flow.income.into(),
            expense: flow.expense.into(),
        };
        FlowsDto {
            ars: flow(self.ars),
            usd: flow(self.usd),
        }
    }
}

fn to_dto(record: MovementRecord) -> MovementDto {
    let data = record.data;
    MovementDto {
        id: record.id,
        kind: data.kind.as_str(),
        amount: data.amount.into(),
        date: data.date.format("%Y-%m-%d").to_string(),
        category: data.category,
        description: data.description,
        card_id: data.card_id,
    }
}

fn parse(dto: &MovementInputDto) -> Result<MovementData, DomainError> {
    MovementData::parse(MovementInput {
        kind: &dto.kind,
        amount: &dto.amount,
        currency_code: &dto.currency_code,
        date: &dto.date,
        category: dto.category.as_deref(),
        description: dto.description.as_deref(),
        card_id: dto.card_id.as_deref(),
    })
}

pub fn map_error(error: DomainError) -> AppError {
    match error {
        DomainError::NotFound => {
            AppError::new("not_found", "No se encontró el movimiento.").with_field("id")
        }
        other => AppError::from(other),
    }
}

/// `hidden`: movimientos que el usuario ocultó para simular el mes (D-054).
/// Se listan igual, pero no cuentan en totales, tarjetas ni resultado.
pub fn get_month(
    connection: &Connection,
    month: &str,
    hidden: &[String],
) -> Result<MovementMonthDto, DomainError> {
    let summary = investment_queries::get_monthly_summary(
        connection,
        &SqliteServiceRepository,
        &SqliteInvestmentRepository,
        month,
    )?;
    let month = Month::parse(month)?;
    let records = movement_repository::list_by_month(connection, month)?;

    let mut totals = Flows::zero();
    let mut cards: BTreeMap<String, Flows> = BTreeMap::new();
    for record in records.iter().filter(|record| !hidden.contains(&record.id)) {
        totals.add(&record.data)?;
        if let Some(card_id) = &record.data.card_id {
            cards
                .entry(card_id.clone())
                .or_insert_with(Flows::zero)
                .add(&record.data)?;
        }
    }

    let investments = summary
        .investments()
        .iter()
        .map(|details| &details.derived.net_yield)
        .filter(|net| net.currency() == Currency::Ars)
        .try_fold(
            ExactMoney::from_money(crate::domain::money::Money::zero(Currency::Ars)),
            |total, net| total.checked_add(net),
        )?;
    let services = summary.service_totals().user_share(Currency::Ars).clone();
    let total = movement::month_result(&investments, &services, &totals.ars)?;

    Ok(MovementMonthDto {
        month: month.code(),
        movements: records.into_iter().map(to_dto).collect(),
        totals: totals.to_dto(),
        result: MonthResultDto {
            investments: ExactMoneyDto::from(&investments),
            services: ExactMoneyDto::from(&services),
            total: ExactMoneyDto::from(&total),
        },
        cards: cards
            .into_iter()
            .map(|(card_id, flows)| CardFlowsDto {
                card_id,
                flows: flows.to_dto(),
            })
            .collect(),
        categories: movement_repository::categories(connection)?,
    })
}

pub fn create(connection: &Connection, dto: &MovementInputDto) -> Result<MovementDto, DomainError> {
    Ok(to_dto(movement_repository::create(
        connection,
        &parse(dto)?,
    )?))
}

pub fn update(
    connection: &Connection,
    id: &str,
    dto: &MovementInputDto,
) -> Result<MovementDto, DomainError> {
    Ok(to_dto(movement_repository::update(
        connection,
        id,
        &parse(dto)?,
    )?))
}

pub fn delete(connection: &Connection, id: &str) -> Result<(), DomainError> {
    movement_repository::delete(connection, id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::infrastructure::database;

    fn input(kind: &str, amount: &str, currency: &str) -> MovementInputDto {
        MovementInputDto {
            kind: kind.to_owned(),
            amount: amount.to_owned(),
            currency_code: currency.to_owned(),
            date: "2026-12-10".to_owned(),
            category: None,
            description: Some("Helado".to_owned()),
            card_id: None,
        }
    }

    #[test]
    fn resume_el_mes_por_moneda_y_calcula_el_resultado_en_pesos() {
        let connection = database::open_in_memory().unwrap();
        create(&connection, &input("income", "50000", "ARS")).unwrap();
        create(&connection, &input("expense", "3500,50", "ARS")).unwrap();
        create(&connection, &input("expense", "20", "USD")).unwrap();

        let month = get_month(&connection, "2026-12", &[]).unwrap();

        assert_eq!(month.movements.len(), 3);
        assert_eq!(month.totals.ars.income.minor_units, "5000000");
        assert_eq!(month.totals.ars.expense.minor_units, "350050");
        assert_eq!(month.totals.usd.expense.minor_units, "2000");
        // Sin cauciones ni servicios: 50000 − 3500,50; los dólares no entran.
        assert_eq!(month.result.total.rounded_minor, "4649950");
        assert!(
            get_month(&connection, "2026-11", &[])
                .unwrap()
                .movements
                .is_empty()
        );
    }

    #[test]
    fn los_movimientos_ocultos_se_listan_pero_no_cuentan() {
        let connection = database::open_in_memory().unwrap();
        create(&connection, &input("income", "50000", "ARS")).unwrap();
        let helado = create(&connection, &input("expense", "3500,50", "ARS")).unwrap();

        let month = get_month(&connection, "2026-12", &[helado.id]).unwrap();

        assert_eq!(month.movements.len(), 2);
        assert_eq!(month.totals.ars.expense.minor_units, "0");
        assert_eq!(month.result.total.rounded_minor, "5000000");
    }

    #[test]
    fn valida_antes_de_guardar() {
        let connection = database::open_in_memory().unwrap();
        let error = map_error(create(&connection, &input("expense", "0", "ARS")).unwrap_err());
        assert_eq!(error.field.as_deref(), Some("amount"));
        assert_eq!(
            map_error(delete(&connection, "x").unwrap_err()).code,
            "not_found"
        );
    }
}
