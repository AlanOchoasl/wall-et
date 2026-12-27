use tauri::State;
use wall_et_motor::commands::movements as motor;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::movements::{MovementDto, MovementInputDto, MovementMonthDto};

#[tauri::command]
pub fn get_movements_month(
    state: State<'_, AppState>,
    month: String,
    hidden: Option<Vec<String>>,
) -> Result<MovementMonthDto, AppError> {
    motor::get_movements_month(&state.database_path, month, hidden)
}

#[tauri::command]
pub fn create_movement(
    state: State<'_, AppState>,
    input: MovementInputDto,
) -> Result<MovementDto, AppError> {
    motor::create_movement(&state.database_path, input)
}

#[tauri::command]
pub fn update_movement(
    state: State<'_, AppState>,
    id: String,
    input: MovementInputDto,
) -> Result<MovementDto, AppError> {
    motor::update_movement(&state.database_path, id, input)
}

#[tauri::command]
pub fn delete_movement(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    motor::delete_movement(&state.database_path, id)
}
