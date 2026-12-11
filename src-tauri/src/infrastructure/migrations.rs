use chrono::{SecondsFormat, Utc};
use rusqlite::{Connection, params};

use crate::domain::error::DomainError;
use crate::infrastructure::database::sqlite_error;

pub struct Migration {
    pub version: i64,
    pub sql: &'static str,
}

pub const MIGRATIONS: &[Migration] = &[
    Migration {
        version: 1,
        sql: include_str!("migrations/0001_initial.sql"),
    },
    Migration {
        version: 2,
        sql: include_str!("migrations/0002_fee_rates.sql"),
    },
    Migration {
        version: 3,
        sql: include_str!("migrations/0003_service_details.sql"),
    },
    Migration {
        version: 4,
        sql: include_str!("migrations/0004_debit_cards.sql"),
    },
    Migration {
        version: 5,
        sql: include_str!("migrations/0005_movements.sql"),
    },
];

pub fn latest_version() -> i64 {
    MIGRATIONS
        .last()
        .map(|migration| migration.version)
        .unwrap_or(0)
}

pub fn apply(connection: &mut Connection) -> Result<(), DomainError> {
    connection
        .execute_batch(
            "CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                applied_at TEXT NOT NULL
            );",
        )
        .map_err(sqlite_error)?;

    for migration in MIGRATIONS {
        if is_applied(connection, migration.version)? {
            continue;
        }

        let transaction = connection.transaction().map_err(sqlite_error)?;
        transaction
            .execute_batch(migration.sql)
            .map_err(sqlite_error)?;
        transaction
            .execute(
                "INSERT INTO schema_migrations (version, applied_at) VALUES (?1, ?2)",
                params![
                    migration.version,
                    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
                ],
            )
            .map_err(sqlite_error)?;
        transaction.commit().map_err(sqlite_error)?;
    }

    Ok(())
}

pub fn current_version(connection: &Connection) -> Result<i64, DomainError> {
    connection
        .query_row(
            "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
            [],
            |row| row.get(0),
        )
        .map_err(sqlite_error)
}

fn is_applied(connection: &Connection, version: i64) -> Result<bool, DomainError> {
    connection
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = ?1)",
            [version],
            |row| row.get(0),
        )
        .map_err(sqlite_error)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::investment_repository::InvestmentRepository;
    use crate::application::service_repository::ServiceRepository;
    use crate::domain::fee_rates::FeeRates;
    use crate::domain::investment::Month;
    use crate::domain::money::Currency;
    use crate::domain::service::ServiceDetails;
    use crate::infrastructure::investment_repository::SqliteInvestmentRepository;
    use crate::infrastructure::service_repository::SqliteServiceRepository;

    #[test]
    fn aplicar_migraciones_dos_veces_no_duplica_ni_falla() {
        let mut connection = Connection::open_in_memory().unwrap();

        apply(&mut connection).unwrap();
        apply(&mut connection).unwrap();

        let applied: i64 = connection
            .query_row("SELECT COUNT(*) FROM schema_migrations", [], |row| {
                row.get(0)
            })
            .unwrap();

        assert_eq!(applied, i64::try_from(MIGRATIONS.len()).unwrap());
        assert_eq!(current_version(&connection).unwrap(), latest_version());
    }

    #[test]
    fn crea_las_tablas_de_la_primera_version() {
        let mut connection = Connection::open_in_memory().unwrap();
        apply(&mut connection).unwrap();

        for table in ["service", "investment", "app_setting"] {
            let exists: bool = connection
                .query_row(
                    "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1)",
                    [table],
                    |row| row.get(0),
                )
                .unwrap();

            assert!(exists, "falta la tabla {table}");
        }
    }

    #[test]
    fn migrar_desde_la_version_2_conserva_los_servicios_con_datos_vacios() {
        let mut connection = Connection::open_in_memory().unwrap();
        connection
            .execute_batch(&format!(
                "{}
                {}
                CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
                INSERT INTO schema_migrations VALUES (1, 'antes'), (2, 'antes');
                INSERT INTO service (id, name, total_cost_minor, currency_code, shared_people_count, notes, status, created_at, updated_at)
                VALUES (
                    '00000000-0000-4000-8000-000000000000', 'Spotify', 452000, 'ARS', 6, 'familiar',
                    'active', '2026-03-01T00:00:00.000Z', '2026-03-01T00:00:00.000Z'
                );",
                MIGRATIONS[0].sql, MIGRATIONS[1].sql
            ))
            .unwrap();

        apply(&mut connection).unwrap();

        let records = SqliteServiceRepository.list_active(&connection).unwrap();
        let service = records[0].service();
        assert_eq!(records.len(), 1);
        assert_eq!(service.name(), "Spotify");
        assert_eq!(service.total_cost().minor_units(), 452_000);
        assert_eq!(service.notes(), Some("familiar"));
        assert_eq!(service.details(), &ServiceDetails::default());
    }

    #[test]
    fn migrar_desde_la_version_1_conserva_cauciones_y_siembra_tarifas() {
        let mut connection = Connection::open_in_memory().unwrap();
        connection
            .execute_batch(&format!(
                "{}
                CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
                INSERT INTO schema_migrations VALUES (1, 'antes');
                INSERT INTO investment VALUES (
                    '00000000-0000-4000-8000-000000000000', '2026-03', 250000000, 'ARS', 2450, 34,
                    559805, '2026-03-01T00:00:00.000Z', '2026-03-01T00:00:00.000Z'
                );",
                MIGRATIONS[0].sql
            ))
            .unwrap();

        apply(&mut connection).unwrap();

        let records = SqliteInvestmentRepository
            .list_by_month(&connection, Month::parse("2026-03").unwrap())
            .unwrap();
        let costs = records[0].investment().costs();
        assert_eq!(costs.manual_amount().unwrap().minor_units(), 559_805);
        assert!(costs.rates().is_none());

        for (currency, verified) in [(Currency::Ars, true), (Currency::Usd, false)] {
            let current = SqliteInvestmentRepository
                .fee_rates(&connection, currency)
                .unwrap();
            assert_eq!(current.rates, FeeRates::default_for(currency));
            assert_eq!(current.verified, verified);
        }
    }
}
