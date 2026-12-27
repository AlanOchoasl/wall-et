use std::path::Path;

use crate::application::error::AppError;
use crate::application::movements::{
    self, MovementDto, MovementInputDto, MovementMonthDto, map_error,
};
use crate::infrastructure::database;

pub fn get_movements_month(
    database_path: &Path,
    month: String,
    hidden: Option<Vec<String>>,
) -> Result<MovementMonthDto, AppError> {
    let connection = database::open(database_path)?;
    movements::get_month(&connection, &month, &hidden.unwrap_or_default()).map_err(map_error)
}

pub fn create_movement(
    database_path: &Path,
    input: MovementInputDto,
) -> Result<MovementDto, AppError> {
    let connection = database::open(database_path)?;
    movements::create(&connection, &input).map_err(map_error)
}

pub fn update_movement(
    database_path: &Path,
    id: String,
    input: MovementInputDto,
) -> Result<MovementDto, AppError> {
    let connection = database::open(database_path)?;
    movements::update(&connection, &id, &input).map_err(map_error)
}

pub fn delete_movement(database_path: &Path, id: String) -> Result<(), AppError> {
    let connection = database::open(database_path)?;
    movements::delete(&connection, &id).map_err(map_error)
}
