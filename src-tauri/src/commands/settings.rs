use tauri::State;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::theme;
use crate::infrastructure::database;
use crate::infrastructure::settings_repository::SqliteSettingsRepository;

const REPOSITORY: SqliteSettingsRepository = SqliteSettingsRepository;

#[tauri::command]
pub fn get_theme(state: State<'_, AppState>) -> Result<String, AppError> {
    let connection = database::open(&state.database_path)?;
    theme::get_theme(&connection, &REPOSITORY).map_err(theme::map_theme_error)
}

#[tauri::command]
pub fn set_theme(state: State<'_, AppState>, value: String) -> Result<String, AppError> {
    let connection = database::open(&state.database_path)?;
    theme::set_theme(&connection, &REPOSITORY, value.as_str()).map_err(theme::map_theme_error)
}
