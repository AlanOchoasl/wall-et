use std::path::Path;

use tauri::State;

use crate::AppState;
use crate::application::app_status::{self, AppStatusDto};
use crate::application::error::AppError;

#[tauri::command]
pub fn get_app_status(state: State<'_, AppState>) -> Result<AppStatusDto, AppError> {
    get_app_status_at(&state.database_path)
}

fn get_app_status_at(database_path: &Path) -> Result<AppStatusDto, AppError> {
    app_status::get(database_path).map_err(AppError::from)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::infrastructure::database;

    #[test]
    fn informa_la_base_lista() {
        let directory = tempfile::tempdir().unwrap();

        let status = get_app_status_at(&database::resolve_path(directory.path())).unwrap();

        assert!(status.database_ready);
    }

    #[test]
    fn base_inaccesible_devuelve_persistencia_sin_campo() {
        // Un directorio no puede abrirse como base de datos.
        let directory = tempfile::tempdir().unwrap();

        let error = get_app_status_at(directory.path()).unwrap_err();

        assert_eq!(error.code, "persistence");
        assert!(error.field.is_none());
    }
}
