use tauri::State;
use wall_et_motor::commands::settings as motor;

use crate::AppState;
use crate::application::error::AppError;

#[tauri::command]
pub fn get_theme(state: State<'_, AppState>) -> Result<String, AppError> {
    motor::get_theme(&state.database_path)
}

#[tauri::command]
pub fn set_theme(state: State<'_, AppState>, value: String) -> Result<String, AppError> {
    motor::set_theme(&state.database_path, value)
}

#[tauri::command]
pub fn get_sound_enabled(state: State<'_, AppState>) -> Result<bool, AppError> {
    motor::get_sound_enabled(&state.database_path)
}

#[tauri::command]
pub fn set_sound_enabled(state: State<'_, AppState>, enabled: bool) -> Result<bool, AppError> {
    motor::set_sound_enabled(&state.database_path, enabled)
}
