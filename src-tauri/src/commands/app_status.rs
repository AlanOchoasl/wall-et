use tauri::State;
use wall_et_motor::commands::app_status as motor;

use crate::AppState;
use crate::application::app_status::AppStatusDto;
use crate::application::error::AppError;

#[tauri::command]
pub fn get_app_status(state: State<'_, AppState>) -> Result<AppStatusDto, AppError> {
    motor::get_app_status(&state.database_path)
}
