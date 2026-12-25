//! Apertura de una terminal externa en el directorio del proyecto (D-019, D-040).
//!
//! No ejecuta `opencode` ni envía comandos a la terminal, y no accede a la persistencia.

use std::fmt;
use std::path::{Path, PathBuf};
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

    shell_open(&validate_launch(directory, &shell)?)
}

/// Programa y directorio de la terminal. No hay argumentos ni comandos.
#[derive(Debug, PartialEq, Eq)]
struct TerminalLaunch {
    program: PathBuf,
    directory: PathBuf,
}

fn validate_launch(directory: &Path, program: &Path) -> Result<TerminalLaunch, TerminalError> {
    if !directory.is_dir() {
        return Err(TerminalError::DirectoryUnavailable(directory.to_path_buf()));
    }
    Ok(TerminalLaunch {
        program: program.to_path_buf(),
        directory: directory.to_path_buf(),
    })
}

/// Abre el programa como lo haría el Explorador: con ventana propia y visible, sin una
/// consola intermedia y sin heredar la entrada ni la salida de la aplicación (D-059).
#[cfg(windows)]
fn shell_open(launch: &TerminalLaunch) -> Result<(), TerminalError> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let wide = |path: &Path| -> Vec<u16> { path.as_os_str().encode_wide().chain([0]).collect() };
    let program = wide(&launch.program);
    let directory = wide(&launch.directory);

    // SAFETY: los punteros apuntan a cadenas UTF-16 terminadas en cero que viven hasta
    // después de la llamada; los nulos son valores admitidos por la función.
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            std::ptr::null(),
            program.as_ptr(),
            std::ptr::null(),
            directory.as_ptr(),
            SW_SHOWNORMAL,
        )
    } as isize;

    // Un valor mayor que 32 indica éxito.
    if result > 32 {
        Ok(())
    } else {
        Err(TerminalError::Launch(format!("código {result}")))
    }
}

#[cfg(not(windows))]
fn shell_open(_launch: &TerminalLaunch) -> Result<(), TerminalError> {
    Err(TerminalError::Launch(
        "solo está disponible en Windows".to_owned(),
    ))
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
    fn abre_powershell_en_el_directorio_validado() {
        let parent = tempfile::tempdir().unwrap();
        let directory = parent.path().join("Disco Local (A) & 1 - Projects");
        std::fs::create_dir(&directory).unwrap();
        let shell = powershell_path(Path::new(SYSTEM32));

        assert_eq!(
            validate_launch(&directory, &shell).unwrap(),
            TerminalLaunch {
                program: shell,
                directory
            }
        );
    }

    /// Abre una terminal real: se corre a mano con `cargo test -- --ignored`.
    #[test]
    #[ignore = "abre una ventana de PowerShell"]
    fn abre_una_terminal_real() {
        open_terminal(&project_directory()).unwrap();
    }

    #[test]
    fn rechaza_un_directorio_inexistente() {
        let parent = tempfile::tempdir().unwrap();
        let missing = parent.path().join("no-existe");

        assert_eq!(
            validate_launch(&missing, Path::new(SYSTEM32)).unwrap_err(),
            TerminalError::DirectoryUnavailable(missing)
        );
    }

    #[test]
    fn rechaza_una_ruta_que_es_un_archivo() {
        let file = tempfile::NamedTempFile::new().unwrap();

        assert_eq!(
            validate_launch(file.path(), Path::new(SYSTEM32)).unwrap_err(),
            TerminalError::DirectoryUnavailable(file.path().to_path_buf())
        );
    }
}
