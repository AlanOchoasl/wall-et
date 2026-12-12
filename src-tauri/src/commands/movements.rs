use tauri::State;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::movements::{
    self, MovementDto, MovementInputDto, MovementMonthDto, map_error,
};
use crate::infrastructure::database;

#[tauri::command]
pub fn get_movements_month(
    state: State<'_, AppState>,
    month: String,
    hidden: Option<Vec<String>>,
) -> Result<MovementMonthDto, AppError> {
    let connection = database::open(&state.database_path)?;
    movements::get_month(&connection, &month, &hidden.unwrap_or_default()).map_err(map_error)
}

#[tauri::command]
pub fn create_movement(
    state: State<'_, AppState>,
    input: MovementInputDto,
) -> Result<MovementDto, AppError> {
    let connection = database::open(&state.database_path)?;
    movements::create(&connection, &input).map_err(map_error)
}

#[tauri::command]
pub fn update_movement(
    state: State<'_, AppState>,
    id: String,
    input: MovementInputDto,
) -> Result<MovementDto, AppError> {
    let connection = database::open(&state.database_path)?;
    movements::update(&connection, &id, &input).map_err(map_error)
}

#[tauri::command]
pub fn delete_movement(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let connection = database::open(&state.database_path)?;
    movements::delete(&connection, &id).map_err(map_error)
}
