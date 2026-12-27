//! Entrada del motor para el navegador (D-061). Recibe el nombre del comando y
//! sus argumentos en JSON, igual que Tauri en el escritorio.
pub mod dispatch;

#[cfg(target_family = "wasm")]
mod web {
    use std::path::Path;

    use sqlite_wasm_vfs::sahpool::{OpfsSAHPoolCfg, install};
    use wasm_bindgen::prelude::*;

    const DATABASE: &str = wall_et_motor::infrastructure::database::DATABASE_FILE_NAME;

    #[wasm_bindgen(getter_with_clone)]
    pub struct ExportedFile {
        pub name: String,
        pub bytes: Vec<u8>,
    }

    /// Usa el almacenamiento privado del navegador como disco. Requiere un worker.
    #[wasm_bindgen]
    pub async fn start() -> Result<(), JsValue> {
        install::<sqlite_wasm_rs::WasmOsCallback>(&OpfsSAHPoolCfg::default(), true)
            .await
            .map(|_| ())
            .map_err(|error| JsValue::from_str(&error.to_string()))
    }

    /// Devuelve el resultado en JSON; el error también es un JSON de `AppError`.
    #[wasm_bindgen]
    pub fn invoke(command: &str, args: &str) -> Result<String, String> {
        crate::dispatch::invoke(Path::new(DATABASE), command, args)
    }

    #[wasm_bindgen]
    pub fn annual_summary_pdf(year: &str) -> Result<ExportedFile, String> {
        crate::dispatch::annual_summary_pdf(Path::new(DATABASE), year)
            .map(|(name, bytes)| ExportedFile { name, bytes })
    }
}
