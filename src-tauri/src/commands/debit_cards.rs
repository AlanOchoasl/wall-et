use std::path::Path;

use tauri::State;

use crate::AppState;
use crate::application::debit_cards::{self, DebitCardDto, DebitCardInputDto, map_error};
use crate::application::error::AppError;
use crate::infrastructure::database;

#[tauri::command]
pub fn list_debit_cards(state: State<'_, AppState>) -> Result<Vec<DebitCardDto>, AppError> {
    list_at(&state.database_path)
}

#[tauri::command]
pub fn create_debit_card(
    state: State<'_, AppState>,
    input: DebitCardInputDto,
) -> Result<DebitCardDto, AppError> {
    let connection = database::open(&state.database_path)?;
    debit_cards::create(&connection, &input).map_err(map_error)
}

#[tauri::command]
pub fn update_debit_card(
    state: State<'_, AppState>,
    id: String,
    input: DebitCardInputDto,
) -> Result<DebitCardDto, AppError> {
    let connection = database::open(&state.database_path)?;
    debit_cards::update(&connection, &id, &input).map_err(map_error)
}

#[tauri::command]
pub fn delete_debit_card(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let connection = database::open(&state.database_path)?;
    debit_cards::delete(&connection, &id).map_err(map_error)
}

fn list_at(database_path: &Path) -> Result<Vec<DebitCardDto>, AppError> {
    let connection = database::open(database_path)?;
    debit_cards::list(&connection).map_err(map_error)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn una_base_nueva_no_tiene_tarjetas() {
        let directory = tempfile::tempdir().unwrap();
        let path = database::resolve_path(directory.path());
        assert!(list_at(&path).unwrap().is_empty());
    }
}
