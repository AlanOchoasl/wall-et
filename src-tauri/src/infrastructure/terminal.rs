//! Apertura de una terminal externa en el directorio del proyecto (D-019, D-040).
//!
//! No ejecuta `opencode` ni envía comandos a la terminal, y no accede a la persistencia.

use std::fmt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

/// Evita mostrar la consola intermedia de `cmd`; `start` crea la ventana visible.
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TerminalError {
    DirectoryUnavailable(PathBuf),
    Launch(String),
}

impl fmt::Display for TerminalError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::DirectoryUnavailable(path) => write!(
                f,
                "No se encontró el directorio del proyecto: {}",
                path.display()
            ),
            Self::Launch(message) => write!(f, "No se pudo abrir la terminal: {message}"),
        }
    }
}

impl std::error::Error for TerminalError {}

/// Directorio raíz del proyecto, fijado al compilar.
pub fn project_directory() -> PathBuf {
    let manifest = Path::new(env!("CARGO_MANIFEST_DIR"));
    manifest.parent().unwrap_or(manifest).to_path_buf()
}

pub fn open_terminal(directory: &Path) -> Result<(), TerminalError> {
    let system32 = system32_directory();
    let shell = powershell_path(&system32);
    if !shell.is_file() {
        return Err(TerminalError::Launch(format!(
            "no se encontró {}",
            shell.display()
        )));
    }

    let status = build_command(directory, &system32)?
        .status()
        .map_err(|error| TerminalError::Launch(error.to_string()))?;

    if status.success() {
        Ok(())
    } else {
        Err(TerminalError::Launch(status.to_string()))
    }
}

/// Usa `start` porque una terminal lanzada directamente hereda la entrada y la salida de la
/// aplicación y puede cerrarse sola. El directorio no forma parte de los argumentos.
fn build_command(directory: &Path, system32: &Path) -> Result<Command, TerminalError> {
    if !directory.is_dir() {
        return Err(TerminalError::DirectoryUnavailable(directory.to_path_buf()));
    }

    let mut command = Command::new(system32.join("cmd.exe"));
    command
        .args(["/D", "/C", "start", ""])
        .arg(powershell_path(system32))
        .current_dir(directory)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut command, CREATE_NO_WINDOW);

    Ok(command)
}

fn powershell_path(system32: &Path) -> PathBuf {
    system32.join(r"WindowsPowerShell\v1.0\powershell.exe")
}

fn system32_directory() -> PathBuf {
    std::env::var_os("SystemRoot")
        .map_or_else(|| PathBuf::from(r"C:\Windows"), PathBuf::from)
        .join("System32")
}

#[cfg(test)]
mod tests {
    use super::*;

    const SYSTEM32: &str = r"C:\Windows\System32";

    #[test]
    fn el_directorio_del_proyecto_es_la_raiz_del_repositorio() {
        let directory = project_directory();

        assert!(directory.join("package.json").is_file());
        assert!(directory.join("src-tauri").is_dir());
    }

    #[test]
    fn el_comando_usa_argumentos_fijos_y_no_incluye_el_directorio() {
        let parent = tempfile::tempdir().unwrap();
        let directory = parent.path().join("Disco Local (A) & 1 - Projects");
        std::fs::create_dir(&directory).unwrap();

        let system32 = Path::new(SYSTEM32);
        let command = build_command(&directory, system32).unwrap();
        let shell = powershell_path(system32);
        let args: Vec<_> = command.get_args().collect();

        assert_eq!(command.get_program(), system32.join("cmd.exe"));
        assert_eq!(args[..4], ["/D", "/C", "start", ""]);
        assert_eq!(args[4..], [shell.as_os_str()]);
        assert_eq!(command.get_current_dir(), Some(directory.as_path()));
    }

    #[test]
    fn rechaza_un_directorio_inexistente() {
        let parent = tempfile::tempdir().unwrap();
        let missing = parent.path().join("no-existe");

        assert_eq!(
            build_command(&missing, Path::new(SYSTEM32)).unwrap_err(),
            TerminalError::DirectoryUnavailable(missing)
        );
    }

    #[test]
    fn rechaza_una_ruta_que_es_un_archivo() {
        let file = tempfile::NamedTempFile::new().unwrap();

        assert_eq!(
            build_command(file.path(), Path::new(SYSTEM32)).unwrap_err(),
            TerminalError::DirectoryUnavailable(file.path().to_path_buf())
        );
    }
}
