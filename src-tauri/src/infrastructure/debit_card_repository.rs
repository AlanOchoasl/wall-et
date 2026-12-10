use chrono::{SecondsFormat, Utc};
use rusqlite::{Connection, OptionalExtension, Row, params};
use uuid::Uuid;

use crate::domain::debit_card::{CardExpiry, CardNetwork, DebitCardData};
use crate::domain::error::DomainError;
use crate::infrastructure::database::sqlite_error;

const COLUMNS: &str = "id, issuer, last_four, network, expiry, alias, cbu, color";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DebitCardRecord {
    pub id: String,
    pub data: DebitCardData,
}

/// id, [empresa, últimos 4, red, vencimiento, color], alias, CBU.
type RawCard = (String, [String; 5], Option<String>, Option<String>);

fn now() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

fn read_row(row: &Row<'_>) -> rusqlite::Result<RawCard> {
    Ok((
        row.get(0)?,
        [
            row.get(1)?,
            row.get(2)?,
            row.get(3)?,
            row.get(4)?,
            row.get(7)?,
        ],
        row.get(5)?,
        row.get(6)?,
    ))
}

fn to_record(
    (id, [issuer, last_four, network, expiry, color], alias, cbu): RawCard,
) -> Result<DebitCardRecord, DomainError> {
    let network = CardNetwork::parse(&network)
        .map_err(|_| DomainError::persistence(format!("red guardada inválida: {network}")))?;
    Ok(DebitCardRecord {
        id,
        data: DebitCardData {
            issuer,
            last_four,
            network,
            expiry: CardExpiry::parse_stored(&expiry)?,
            alias,
            cbu,
            color,
        },
    })
}

pub fn list(connection: &Connection) -> Result<Vec<DebitCardRecord>, DomainError> {
    let mut statement = connection
        .prepare(&format!(
            "SELECT {COLUMNS} FROM debit_card ORDER BY rowid ASC"
        ))
        .map_err(sqlite_error)?;
    let rows = statement
        .query_map([], read_row)
        .map_err(sqlite_error)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(sqlite_error)?;
    rows.into_iter().map(to_record).collect()
}

fn get(connection: &Connection, id: &str) -> Result<DebitCardRecord, DomainError> {
    let row = connection
        .query_row(
            &format!("SELECT {COLUMNS} FROM debit_card WHERE id = ?1"),
            [id],
            read_row,
        )
        .optional()
        .map_err(sqlite_error)?
        .ok_or(DomainError::NotFound)?;
    to_record(row)
}

pub fn create(
    connection: &Connection,
    data: &DebitCardData,
) -> Result<DebitCardRecord, DomainError> {
    let id = Uuid::new_v4().to_string();
    let now = now();
    connection
        .execute(
            "INSERT INTO debit_card (id, issuer, last_four, network, expiry, alias, cbu, color, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)",
            params![
                id,
                data.issuer,
                data.last_four,
                data.network.as_str(),
                data.expiry.to_stored(),
                data.alias,
                data.cbu,
                data.color,
                now
            ],
        )
        .map_err(sqlite_error)?;
    get(connection, &id)
}

pub fn update(
    connection: &Connection,
    id: &str,
    data: &DebitCardData,
) -> Result<DebitCardRecord, DomainError> {
    let changed = connection
        .execute(
            "UPDATE debit_card SET issuer = ?2, last_four = ?3, network = ?4, expiry = ?5, alias = ?6, cbu = ?7, color = ?8, updated_at = ?9 WHERE id = ?1",
            params![
                id,
                data.issuer,
                data.last_four,
                data.network.as_str(),
                data.expiry.to_stored(),
                data.alias,
                data.cbu,
                data.color,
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
        .execute("DELETE FROM debit_card WHERE id = ?1", [id])
        .map_err(sqlite_error)?;
    if changed == 0 {
        return Err(DomainError::NotFound);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::debit_card::DebitCardInput;
    use crate::infrastructure::database;

    fn card(issuer: &str) -> DebitCardData {
        DebitCardData::parse(DebitCardInput {
            issuer,
            last_four: "0042",
            network: "mastercard",
            expiry: "01/28",
            alias: None,
            cbu: Some("0000003100012345678901"),
            color: "sky",
        })
        .unwrap()
    }

    #[test]
    fn crea_lista_edita_y_elimina_en_orden_de_carga() {
        let connection = database::open_in_memory().unwrap();
        let first = create(&connection, &card("Mercado Pago")).unwrap();
        let second = create(&connection, &card("Ualá")).unwrap();
        assert_eq!(first.data.last_four, "0042");

        let edited = update(&connection, &first.id, &card("Lemon")).unwrap();
        assert_eq!(edited.data.issuer, "Lemon");
        assert_eq!(list(&connection).unwrap(), vec![edited, second.clone()]);

        delete(&connection, &first.id).unwrap();
        assert_eq!(list(&connection).unwrap(), vec![second]);
        assert!(matches!(
            delete(&connection, &first.id),
            Err(DomainError::NotFound)
        ));
        assert!(matches!(
            update(&connection, &first.id, &card("X")),
            Err(DomainError::NotFound)
        ));
    }

    #[test]
    fn la_base_rechaza_un_numero_completo() {
        let connection = database::open_in_memory().unwrap();
        let mut data = card("Brubank");
        data.last_four = "4509123412341234".to_owned();
        assert!(create(&connection, &data).is_err());
    }
}
