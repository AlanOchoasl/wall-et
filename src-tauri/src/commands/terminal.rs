use std::path::Path;

use crate::application::error::AppError;
use crate::infrastructure::terminal::{self, TerminalError};

fn open_terminal_with(
    directory: &Path,
    open: impl FnOnce(&Path) -> Result<(), TerminalError>,
) -> Result<(), AppError> {
    open(directory).map_err(|error| AppError::new("terminal", error.to_string()))
}

/// No recibe datos de la interfaz ni el estado con la ruta de la base.
#[tauri::command(async)]
pub fn open_terminal() -> Result<(), AppError> {
    open_terminal_with(&terminal::project_directory(), terminal::open_terminal)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn apertura_exitosa_usa_el_directorio_recibido() {
        let directory = terminal::project_directory();
        let mut opened = None;

        let result = open_terminal_with(&directory, |path| {
            opened = Some(path.to_path_buf());
            Ok(())
        });

        assert_eq!(opened, Some(directory));
        assert_eq!(serde_json::to_value(result).unwrap(), json!({ "Ok": null }));
    }

    #[test]
    fn fallo_de_apertura_devuelve_error_serializable() {
        let error = open_terminal_with(Path::new("proyecto"), |_| {
            Err(TerminalError::Launch("acceso denegado".to_owned()))
        })
        .unwrap_err();

        assert_eq!(
            serde_json::to_value(error).unwrap(),
            json!({
                "code": "terminal",
                "message": "No se pudo abrir la terminal: acceso denegado"
            })
        );
    }

    #[test]
    fn la_apertura_no_depende_de_la_persistencia_ni_de_datos_financieros() {
        for source in [
            include_str!("terminal.rs"),
            include_str!("../infrastructure/terminal.rs"),
        ] {
            let production = source.split("#[cfg(test)]").next().unwrap();
            for forbidden in [
                "AppState",
                "database",
                "rusqlite",
                "_repository",
                "investment",
                "service",
            ] {
                assert!(!production.contains(forbidden), "usa {forbidden}");
            }
        }
    }

    #[test]
    fn directorio_inexistente_informa_la_ruta_sin_abrir_la_terminal() {
        let parent = tempfile::tempdir().unwrap();
        let missing = parent.path().join("no-existe");

        let error = open_terminal_with(&missing, terminal::open_terminal).unwrap_err();

        assert_eq!(error.code, "terminal");
        assert!(error.message.contains("No se encontró el directorio"));
        assert!(error.message.contains("no-existe"));
    }
}
