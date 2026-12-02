use rusqlite::Connection;

use crate::application::error::AppError;
use crate::application::settings_repository::{SettingKey, SettingsRepository};
use crate::domain::error::DomainError;

pub const THEME_SETTING_KEY: &str = "theme";
pub const THEME_DARK: &str = "dark";
pub const THEME_LIGHT: &str = "light";

fn theme_key() -> SettingKey {
    SettingKey::parse(THEME_SETTING_KEY).expect("theme setting key must be valid")
}

fn normalize_theme(value: &str) -> Option<&'static str> {
    match value {
        THEME_DARK => Some(THEME_DARK),
        THEME_LIGHT => Some(THEME_LIGHT),
        _ => None,
    }
}

pub fn get_theme<R>(connection: &Connection, repository: &R) -> Result<String, DomainError>
where
    R: SettingsRepository + ?Sized,
{
    let record = repository.get(connection, &theme_key())?;
    let theme = record
        .as_ref()
        .and_then(|record| normalize_theme(record.value()))
        .unwrap_or(THEME_DARK);
    Ok(theme.to_owned())
}

pub fn set_theme<R>(
    connection: &Connection,
    repository: &R,
    value: &str,
) -> Result<String, DomainError>
where
    R: SettingsRepository + ?Sized,
{
    let theme = normalize_theme(value)
        .ok_or_else(|| DomainError::validation("theme", "El tema debe ser dark o light."))?;
    repository.set(connection, &theme_key(), theme)?;
    Ok(theme.to_owned())
}

pub fn map_theme_error(error: DomainError) -> AppError {
    match error {
        DomainError::Validation {
            field: "theme",
            message,
        } => AppError::new("validation", message).with_field("theme"),
        other => AppError::from(other),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::infrastructure::database;
    use crate::infrastructure::settings_repository::SqliteSettingsRepository;

    const REPOSITORY: SqliteSettingsRepository = SqliteSettingsRepository;

    #[test]
    fn get_theme_devuelve_dark_si_no_existe() {
        let connection = database::open_in_memory().unwrap();
        let theme = get_theme(&connection, &REPOSITORY).unwrap();
        assert_eq!(theme, "dark");
    }

    #[test]
    fn get_theme_devuelve_dark_si_valor_es_invalido() {
        let connection = database::open_in_memory().unwrap();
        REPOSITORY.set(&connection, &theme_key(), "sepia").unwrap();
        let theme = get_theme(&connection, &REPOSITORY).unwrap();
        assert_eq!(theme, "dark");
    }

    #[test]
    fn set_theme_persiste_valores_validos() {
        let connection = database::open_in_memory().unwrap();
        let saved = set_theme(&connection, &REPOSITORY, "light").unwrap();
        let loaded = get_theme(&connection, &REPOSITORY).unwrap();
        assert_eq!(saved, "light");
        assert_eq!(loaded, "light");
    }

    #[test]
    fn set_theme_rechaza_valor_invalido() {
        let connection = database::open_in_memory().unwrap();
        let error = set_theme(&connection, &REPOSITORY, "sepia").unwrap_err();
        match error {
            DomainError::Validation { field, .. } => assert_eq!(field, "theme"),
            other => panic!("unexpected error: {other:?}"),
        }
    }

    #[test]
    fn set_theme_no_persiste_valor_invalido() {
        let connection = database::open_in_memory().unwrap();
        REPOSITORY.set(&connection, &theme_key(), "dark").unwrap();
        let _ = set_theme(&connection, &REPOSITORY, "sepia").unwrap_err();
        let loaded = get_theme(&connection, &REPOSITORY).unwrap();
        assert_eq!(loaded, "dark");
    }
}
