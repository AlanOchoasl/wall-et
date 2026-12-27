use chrono::{NaiveDate, SecondsFormat, Utc};
use rusqlite::{Connection, OptionalExtension, Row, params};
use uuid::Uuid;

use crate::domain::error::DomainError;
use crate::domain::investment::Month;
use crate::domain::money::{Currency, Money};
use crate::domain::movement::{MovementData, MovementKind};
use crate::infrastructure::database::sqlite_error;

const COLUMNS: &str = "id, kind, amount_minor, currency_code, date, category, description, card_id";

#[derive(Debug, Clone)]
pub struct MovementRecord {
    pub id: String,
    pub data: MovementData,
}

/// id, tipo, centavos, moneda, fecha, categoría, descripción, tarjeta.
type RawMovement = (
    String,
    String,
    i64,
    String,
    String,
    Option<String>,
    Option<String>,
    Option<String>,
);

fn read_row(row: &Row<'_>) -> rusqlite::Result<RawMovement> {
    Ok((
        row.get(0)?,
        row.get(1)?,
        row.get(2)?,
        row.get(3)?,
        row.get(4)?,
        row.get(5)?,
        row.get(6)?,
        row.get(7)?,
    ))
}

fn to_record(raw: RawMovement) -> Result<MovementRecord, DomainError> {
    let (id, kind, amount, currency, date, category, description, card_id) = raw;
    let corrupt =
        |what: &str| DomainError::persistence(format!("movimiento guardado inválido: {what}"));
    let currency = Currency::from_code(&currency).ok_or_else(|| corrupt("moneda"))?;
    Ok(MovementRecord {
        id,
        data: MovementData {
            kind: MovementKind::parse(&kind).map_err(|_| corrupt("tipo"))?,
            amount: Money::from_minor_units(amount, currency),
            date: NaiveDate::parse_from_str(&date, "%Y-%m-%d").map_err(|_| corrupt("fecha"))?,
            category,
            description,
            card_id,
        },
    })
}

fn now() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

fn ensure_card_exists(connection: &Connection, card_id: Option<&str>) -> Result<(), DomainError> {
    let Some(card_id) = card_id else {
        return Ok(());
    };
    let exists = connection
        .query_row("SELECT 1 FROM debit_card WHERE id = ?1", [card_id], |_| {
            Ok(())
        })
        .optional()
        .map_err(sqlite_error)?
        .is_some();
    if exists {
        Ok(())
    } else {
        Err(DomainError::validation(
            "cardId",
            "La tarjeta elegida ya no existe.",
        ))
    }
}

/// Más recientes primero.
pub fn list_by_month(
    connection: &Connection,
    month: Month,
) -> Result<Vec<MovementRecord>, DomainError> {
    let mut statement = connection
        .prepare(&format!(
            "SELECT {COLUMNS} FROM movement WHERE substr(date, 1, 7) = ?1 ORDER BY date DESC, rowid DESC"
        ))
        .map_err(sqlite_error)?;
    let rows = statement
        .query_map([month.code()], read_row)
        .map_err(sqlite_error)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(sqlite_error)?;
    rows.into_iter().map(to_record).collect()
}

fn get(connection: &Connection, id: &str) -> Result<MovementRecord, DomainError> {
    let row = connection
        .query_row(
            &format!("SELECT {COLUMNS} FROM movement WHERE id = ?1"),
            [id],
            read_row,
        )
        .optional()
        .map_err(sqlite_error)?
        .ok_or(DomainError::NotFound)?;
    to_record(row)
}

pub fn create(connection: &Connection, data: &MovementData) -> Result<MovementRecord, DomainError> {
    ensure_card_exists(connection, data.card_id.as_deref())?;
    let id = Uuid::new_v4().to_string();
    connection
        .execute(
            "INSERT INTO movement (id, kind, amount_minor, currency_code, date, category, description, card_id, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)",
            params![
                id,
                data.kind.as_str(),
                data.amount.minor_units(),
                data.amount.currency().code(),
                data.date.format("%Y-%m-%d").to_string(),
                data.category,
                data.description,
                data.card_id,
                now()
            ],
        )
        .map_err(sqlite_error)?;
    get(connection, &id)
}

pub fn update(
    connection: &Connection,
    id: &str,
    data: &MovementData,
) -> Result<MovementRecord, DomainError> {
    ensure_card_exists(connection, data.card_id.as_deref())?;
    let changed = connection
        .execute(
            "UPDATE movement SET kind = ?2, amount_minor = ?3, currency_code = ?4, date = ?5, category = ?6, description = ?7, card_id = ?8, updated_at = ?9 WHERE id = ?1",
            params![
                id,
                data.kind.as_str(),
                data.amount.minor_units(),
                data.amount.currency().code(),
                data.date.format("%Y-%m-%d").to_string(),
                data.category,
                data.description,
                data.card_id,
                now()
            ],
        )
        .map_err(sqlite_error)?;
    if changed == 0 {
        return Err(DomainError::NotFound);
    }
    get(connection, id)
}

pub fn delete(connection: &Connection, id: &str) -> Result<(), DomainError> {
    let changed = connection
        .execute("DELETE FROM movement WHERE id = ?1", [id])
        .map_err(sqlite_error)?;
    if changed == 0 {
        return Err(DomainError::NotFound);
    }
    Ok(())
}

/// Categorías ya usadas, para sugerirlas.
pub fn categories(connection: &Connection) -> Result<Vec<String>, DomainError> {
    let mut statement = connection
        .prepare("SELECT DISTINCT category FROM movement WHERE category IS NOT NULL ORDER BY category COLLATE NOCASE")
        .map_err(sqlite_error)?;
    statement
        .query_map([], |row| row.get(0))
        .map_err(sqlite_error)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(sqlite_error)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::debit_card::{DebitCardData, DebitCardInput};
    use crate::domain::movement::MovementInput;
    use crate::infrastructure::{database, debit_card_repository};

    fn movement(date: &str, card_id: Option<&str>) -> MovementData {
        MovementData::parse(MovementInput {
            kind: "income",
            amount: "100",
            currency_code: "ARS",
            date,
            category: Some("Ventas"),
            description: None,
            card_id,
        })
        .unwrap()
    }

    #[test]
    fn lista_solo_el_mes_pedido_y_lo_mas_reciente_primero() {
        let connection = database::open_in_memory().unwrap();
        let old = create(&connection, &movement("2026-12-01", None)).unwrap();
        let new = create(&connection, &movement("2026-12-09", None)).unwrap();
        create(&connection, &movement("2026-11-30", None)).unwrap();

        let ids: Vec<_> = list_by_month(&connection, Month::parse("2026-12").unwrap())
            .unwrap()
            .into_iter()
            .map(|record| record.id)
            .collect();
        assert_eq!(ids, vec![new.id, old.id.clone()]);

        delete(&connection, &old.id).unwrap();
        assert!(matches!(
            delete(&connection, &old.id),
            Err(DomainError::NotFound)
        ));
        assert_eq!(categories(&connection).unwrap(), vec!["Ventas"]);
    }

    #[test]
    fn al_eliminar_la_tarjeta_el_movimiento_queda_sin_tarjeta() {
        let connection = database::open_in_memory().unwrap();
        let card = debit_card_repository::create(
            &connection,
            &DebitCardData::parse(DebitCardInput {
                issuer: "Lemon",
                last_four: "1234",
                network: "visa",
                expiry: "01/30",
                alias: None,
                cbu: None,
                color: "green",
            })
            .unwrap(),
        )
        .unwrap();
        let saved = create(&connection, &movement("2026-12-05", Some(&card.id))).unwrap();
        assert_eq!(saved.data.card_id.as_deref(), Some(card.id.as_str()));

        debit_card_repository::delete(&connection, &card.id).unwrap();
        assert_eq!(get(&connection, &saved.id).unwrap().data.card_id, None);

        let error = create(&connection, &movement("2026-12-05", Some(&card.id))).unwrap_err();
        assert!(matches!(
            error,
            DomainError::Validation {
                field: "cardId",
                ..
            }
        ));
    }
}
