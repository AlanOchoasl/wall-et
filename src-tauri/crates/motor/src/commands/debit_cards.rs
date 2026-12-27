use std::path::Path;

use crate::application::debit_cards::{self, DebitCardDto, DebitCardInputDto, map_error};
use crate::application::error::AppError;
use crate::infrastructure::database;

pub fn list_debit_cards(database_path: &Path) -> Result<Vec<DebitCardDto>, AppError> {
    list_at(database_path)
}

pub fn create_debit_card(
    database_path: &Path,
    input: DebitCardInputDto,
) -> Result<DebitCardDto, AppError> {
    let connection = database::open(database_path)?;
    debit_cards::create(&connection, &input).map_err(map_error)
}

pub fn update_debit_card(
    database_path: &Path,
    id: String,
    input: DebitCardInputDto,
) -> Result<DebitCardDto, AppError> {
    let connection = database::open(database_path)?;
    debit_cards::update(&connection, &id, &input).map_err(map_error)
}

pub fn delete_debit_card(database_path: &Path, id: String) -> Result<(), AppError> {
    let connection = database::open(database_path)?;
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
