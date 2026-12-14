//! Comandos de InvertirOnline (D-055). Corren fuera del hilo principal
//! porque esperan respuestas de la red.

use tauri::State;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::iol::{Iol, IolBalancesDto, IolStatusDto, RepoRateDto};
use crate::infrastructure::iol_credentials::WindowsCredentialStore;
use crate::infrastructure::iol_http::UreqHttp;

const STORE: WindowsCredentialStore = WindowsCredentialStore;

fn iol(state: &AppState) -> Iol<'_, UreqHttp, WindowsCredentialStore> {
    Iol {
        session: &state.iol_session,
        http: &state.iol_http,
        store: &STORE,
    }
}

#[tauri::command(async)]
pub fn iol_status(state: State<'_, AppState>) -> Result<IolStatusDto, AppError> {
    iol(&state).status()
}

#[tauri::command(async)]
pub fn iol_connect(
    state: State<'_, AppState>,
    username: String,
    password: String,
    remember: bool,
) -> Result<IolStatusDto, AppError> {
    iol(&state).connect(&username, &password, remember)
}

#[tauri::command(async)]
pub fn iol_disconnect(state: State<'_, AppState>) -> Result<IolStatusDto, AppError> {
    iol(&state).disconnect()
}

#[tauri::command(async)]
pub fn iol_balances(state: State<'_, AppState>) -> Result<IolBalancesDto, AppError> {
    iol(&state).balances()
}

#[tauri::command(async)]
pub fn iol_repo_rates(
    state: State<'_, AppState>,
    currency: String,
) -> Result<Vec<RepoRateDto>, AppError> {
    iol(&state).repo_rates(&currency)
}
