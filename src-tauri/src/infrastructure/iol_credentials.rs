//! Credenciales de InvertirOnline en el Administrador de credenciales de Windows (D-055).
//!
//! Solo se guardan si el usuario elige "Recordar en este equipo". Windows las
//! cifra con la sesión del usuario; nunca van a la base, a archivos ni al registro.

use std::fmt;

use serde::{Deserialize, Serialize};

const SERVICE: &str = "wall-et.invertironline";
const ACCOUNT: &str = "credenciales";

#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Credentials {
    pub username: String,
    pub password: String,
}

impl fmt::Debug for Credentials {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Credentials { .. }")
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct StoreError;

pub trait CredentialStore {
    fn load(&self) -> Result<Option<Credentials>, StoreError>;
    fn save(&self, credentials: &Credentials) -> Result<(), StoreError>;
    fn delete(&self) -> Result<(), StoreError>;
}

#[derive(Default)]
pub struct WindowsCredentialStore;

fn entry() -> Result<keyring::Entry, StoreError> {
    keyring::Entry::new(SERVICE, ACCOUNT).map_err(|_| StoreError)
}

impl CredentialStore for WindowsCredentialStore {
    fn load(&self) -> Result<Option<Credentials>, StoreError> {
        match entry()?.get_password() {
            Ok(secret) => serde_json::from_str(&secret)
                .map(Some)
                .map_err(|_| StoreError),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(_) => Err(StoreError),
        }
    }

    fn save(&self, credentials: &Credentials) -> Result<(), StoreError> {
        let secret = serde_json::to_string(credentials).map_err(|_| StoreError)?;
        entry()?.set_password(&secret).map_err(|_| StoreError)
    }

    fn delete(&self) -> Result<(), StoreError> {
        match entry()?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(_) => Err(StoreError),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn el_debug_no_muestra_usuario_ni_contrasena() {
        let credentials = Credentials {
            username: "usuario".to_owned(),
            password: "secreta".to_owned(),
        };
        let text = format!("{credentials:?}");
        assert!(!text.contains("usuario") && !text.contains("secreta"));
    }
}
