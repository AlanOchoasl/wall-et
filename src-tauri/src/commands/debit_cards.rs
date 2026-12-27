use tauri::State;
use wall_et_motor::commands::debit_cards as motor;

use crate::AppState;
use crate::application::debit_cards::{DebitCardDto, DebitCardInputDto};
use crate::application::error::AppError;

#[tauri::command]
pub fn list_debit_cards(state: State<'_, AppState>) -> Result<Vec<DebitCardDto>, AppError> {
    motor::list_debit_cards(&state.database_path)
}

#[tauri::command]
pub fn create_debit_card(
    state: State<'_, AppState>,
    input: DebitCardInputDto,
) -> Result<DebitCardDto, AppError> {
    motor::create_debit_card(&state.database_path, input)
}

#[tauri::command]
pub fn update_debit_card(
    state: State<'_, AppState>,
    id: String,
    input: DebitCardInputDto,
) -> Result<DebitCardDto, AppError> {
    motor::update_debit_card(&state.database_path, id, input)
}

#[tauri::command]
pub fn delete_debit_card(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    motor::delete_debit_card(&state.database_path, id)
}
