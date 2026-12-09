use std::path::Path;

use tauri::State;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::{sound, theme};
use crate::infrastructure::database;
use crate::infrastructure::settings_repository::SqliteSettingsRepository;

const REPOSITORY: SqliteSettingsRepository = SqliteSettingsRepository;

#[tauri::command]
pub fn get_theme(state: State<'_, AppState>) -> Result<String, AppError> {
    get_theme_at(&state.database_path)
}

#[tauri::command]
pub fn set_theme(state: State<'_, AppState>, value: String) -> Result<String, AppError> {
    set_theme_at(&state.database_path, value.as_str())
}

#[tauri::command]
pub fn get_sound_enabled(state: State<'_, AppState>) -> Result<bool, AppError> {
    get_sound_enabled_at(&state.database_path)
}

#[tauri::command]
pub fn set_sound_enabled(state: State<'_, AppState>, enabled: bool) -> Result<bool, AppError> {
    set_sound_enabled_at(&state.database_path, enabled)
}

fn get_theme_at(database_path: &Path) -> Result<String, AppError> {
    let connection = database::open(database_path)?;
    theme::get_theme(&connection, &REPOSITORY).map_err(theme::map_theme_error)
}

fn set_theme_at(database_path: &Path, value: &str) -> Result<String, AppError> {
    let connection = database::open(database_path)?;
    theme::set_theme(&connection, &REPOSITORY, value).map_err(theme::map_theme_error)
}

fn get_sound_enabled_at(database_path: &Path) -> Result<bool, AppError> {
    let connection = database::open(database_path)?;
    Ok(sound::get_sound_enabled(&connection, &REPOSITORY)?)
}

fn set_sound_enabled_at(database_path: &Path, enabled: bool) -> Result<bool, AppError> {
    let connection = database::open(database_path)?;
    Ok(sound::set_sound_enabled(&connection, &REPOSITORY, enabled)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tema_inicia_oscuro_y_persiste_entre_conexiones() {
        let directory = tempfile::tempdir().unwrap();
        let path = database::resolve_path(directory.path());

        assert_eq!(get_theme_at(&path).unwrap(), "dark");
        assert_eq!(set_theme_at(&path, "light").unwrap(), "light");
        assert_eq!(get_theme_at(&path).unwrap(), "light");
    }

    #[test]
    fn sonido_inicia_activado_y_persiste_sin_cambiar_el_tema() {
        let directory = tempfile::tempdir().unwrap();
        let path = database::resolve_path(directory.path());
        set_theme_at(&path, "light").unwrap();

        assert!(get_sound_enabled_at(&path).unwrap());
        assert!(!set_sound_enabled_at(&path, false).unwrap());
        assert!(!get_sound_enabled_at(&path).unwrap());
        assert!(set_sound_enabled_at(&path, true).unwrap());
        assert!(get_sound_enabled_at(&path).unwrap());
        assert_eq!(get_theme_at(&path).unwrap(), "light");
    }

    #[test]
    fn tema_invalido_devuelve_campo_theme_y_conserva_el_anterior() {
        let directory = tempfile::tempdir().unwrap();
        let path = database::resolve_path(directory.path());
        set_theme_at(&path, "light").unwrap();

        let error = set_theme_at(&path, "sepia").unwrap_err();

        assert_eq!(error.code, "validation");
        assert_eq!(error.field.as_deref(), Some("theme"));
        assert_eq!(get_theme_at(&path).unwrap(), "light");
    }

    #[test]
    fn base_inaccesible_devuelve_persistencia_sin_campo() {
        // Un directorio no puede abrirse como base de datos.
        let directory = tempfile::tempdir().unwrap();

        for error in [
            get_theme_at(directory.path()).unwrap_err(),
            set_theme_at(directory.path(), "light").unwrap_err(),
        ] {
            assert_eq!(error.code, "persistence");
            assert!(error.field.is_none());
        }
    }
}
