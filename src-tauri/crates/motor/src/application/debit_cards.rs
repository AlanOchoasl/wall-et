use chrono::{Datelike, Local};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};

use crate::application::error::AppError;
use crate::domain::debit_card::{CardExpiry, DebitCardData, DebitCardInput};
use crate::domain::error::DomainError;
use crate::infrastructure::debit_card_repository::{self, DebitCardRecord};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebitCardInputDto {
    pub issuer: String,
    pub last_four: String,
    pub network: String,
    pub expiry: String,
    pub alias: Option<String>,
    pub cbu: Option<String>,
    pub color: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DebitCardDto {
    pub id: String,
    pub issuer: String,
    pub last_four: String,
    pub network: &'static str,
    pub expiry: String,
    pub expired: bool,
    pub alias: Option<String>,
    pub cbu: Option<String>,
    pub color: String,
}

fn current_month() -> CardExpiry {
    let today = Local::now().date_naive();
    CardExpiry::from_year_month(today.year() as u16, today.month() as u8)
}

fn to_dto(record: DebitCardRecord, today: CardExpiry) -> DebitCardDto {
    let data = record.data;
    DebitCardDto {
        id: record.id,
        issuer: data.issuer,
        last_four: data.last_four,
        network: data.network.as_str(),
        expiry: data.expiry.to_display(),
        expired: data.expiry.is_expired_at(today),
        alias: data.alias,
        cbu: data.cbu,
        color: data.color,
    }
}

fn parse(dto: &DebitCardInputDto) -> Result<DebitCardData, DomainError> {
    DebitCardData::parse(DebitCardInput {
        issuer: &dto.issuer,
        last_four: &dto.last_four,
        network: &dto.network,
        expiry: &dto.expiry,
        alias: dto.alias.as_deref(),
        cbu: dto.cbu.as_deref(),
        color: &dto.color,
    })
}

pub fn map_error(error: DomainError) -> AppError {
    match error {
        DomainError::NotFound => {
            AppError::new("not_found", "No se encontró la tarjeta.").with_field("id")
        }
        other => AppError::from(other),
    }
}

pub fn list(connection: &Connection) -> Result<Vec<DebitCardDto>, DomainError> {
    let today = current_month();
    Ok(debit_card_repository::list(connection)?
        .into_iter()
        .map(|record| to_dto(record, today))
        .collect())
}

pub fn create(
    connection: &Connection,
    dto: &DebitCardInputDto,
) -> Result<DebitCardDto, DomainError> {
    let record = debit_card_repository::create(connection, &parse(dto)?)?;
    Ok(to_dto(record, current_month()))
}

pub fn update(
    connection: &Connection,
    id: &str,
    dto: &DebitCardInputDto,
) -> Result<DebitCardDto, DomainError> {
    let record = debit_card_repository::update(connection, id, &parse(dto)?)?;
    Ok(to_dto(record, current_month()))
}

pub fn delete(connection: &Connection, id: &str) -> Result<(), DomainError> {
    debit_card_repository::delete(connection, id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::infrastructure::database;

    pub fn input(expiry: &str) -> DebitCardInputDto {
        DebitCardInputDto {
            issuer: "Brubank".to_owned(),
            last_four: "4253".to_owned(),
            network: "visa".to_owned(),
            expiry: expiry.to_owned(),
            alias: Some("mi.alias.bru".to_owned()),
            cbu: None,
            color: "violet".to_owned(),
        }
    }

    #[test]
    fn marca_las_tarjetas_vencidas() {
        let connection = database::open_in_memory().unwrap();
        let old = create(&connection, &input("01/20")).unwrap();
        let valid = create(&connection, &input("12/99")).unwrap();
        assert!(old.expired);
        assert!(!valid.expired);
        assert_eq!(valid.expiry, "12/99");
        assert_eq!(valid.network, "visa");
    }

    #[test]
    fn no_guarda_datos_invalidos() {
        let connection = database::open_in_memory().unwrap();
        let error = map_error(create(&connection, &input("99/99")).unwrap_err());
        assert_eq!(error.field.as_deref(), Some("expiry"));
        assert!(list(&connection).unwrap().is_empty());
        assert_eq!(
            map_error(delete(&connection, "x").unwrap_err()).code,
            "not_found"
        );
    }
}
