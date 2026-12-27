use rusqlite::Connection;

use crate::application::settings_repository::{SettingKey, SettingsRepository};
use crate::domain::error::DomainError;

const SOUND_ON: &str = "on";
const SOUND_OFF: &str = "off";

fn sound_key() -> SettingKey {
    SettingKey::parse("sound").expect("sound setting key must be valid")
}

/// Los sonidos están activados salvo que el usuario los haya apagado (D-048).
pub fn get_sound_enabled<R>(connection: &Connection, repository: &R) -> Result<bool, DomainError>
where
    R: SettingsRepository + ?Sized,
{
    let record = repository.get(connection, &sound_key())?;
    Ok(record.is_none_or(|record| record.value() != SOUND_OFF))
}

pub fn set_sound_enabled<R>(
    connection: &Connection,
    repository: &R,
    enabled: bool,
) -> Result<bool, DomainError>
where
    R: SettingsRepository + ?Sized,
{
    let value = if enabled { SOUND_ON } else { SOUND_OFF };
    repository.set(connection, &sound_key(), value)?;
    Ok(enabled)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::infrastructure::database;
    use crate::infrastructure::settings_repository::SqliteSettingsRepository;

    const REPOSITORY: SqliteSettingsRepository = SqliteSettingsRepository;

    #[test]
    fn sonido_activado_si_falta_o_es_invalido() {
        let connection = database::open_in_memory().unwrap();
        assert!(get_sound_enabled(&connection, &REPOSITORY).unwrap());

        REPOSITORY.set(&connection, &sound_key(), "fuerte").unwrap();
        assert!(get_sound_enabled(&connection, &REPOSITORY).unwrap());
    }
}
