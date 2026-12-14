//! Comandos de InvertirOnline (D-055, D-056). Corren fuera del hilo principal
//! porque esperan respuestas de la red.

use tauri::{AppHandle, State};
use tauri_plugin_notification::NotificationExt;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::iol::{Iol, IolBalancesDto, IolStatusDto, RepoRateDto};
use crate::application::iol_data::{
    PortfolioDto, RateAlertDto, RepoActivityDto, RepoCaucionDto, alert_message, get_rate_alert,
    mark_alerts, rate_alert, set_rate_alert,
};
use crate::infrastructure::database;
use crate::infrastructure::iol_credentials::WindowsCredentialStore;
use crate::infrastructure::iol_http::UreqHttp;
use crate::infrastructure::settings_repository::SqliteSettingsRepository;

const STORE: WindowsCredentialStore = WindowsCredentialStore;
const SETTINGS: SqliteSettingsRepository = SqliteSettingsRepository;

fn iol(state: &AppState) -> Iol<'_, UreqHttp, WindowsCredentialStore> {
    Iol {
        session: &state.iol_session,
        http: &state.iol_http,
        store: &STORE,
    }
}

fn alert_threshold(state: &AppState) -> Result<(bool, Option<i128>), AppError> {
    let connection = database::open(&state.database_path)?;
    Ok(rate_alert(&connection, &SETTINGS)?)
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
    state.iol_alerts.reset();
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
    let mut rates = iol(&state).repo_rates(&currency)?;
    let (enabled, threshold) = alert_threshold(&state)?;
    // El aviso es para cauciones en pesos.
    mark_alerts(
        &mut rates,
        threshold.filter(|_| enabled && currency == "ARS"),
    );
    Ok(rates)
}

#[tauri::command(async)]
pub fn iol_portfolio(
    state: State<'_, AppState>,
    valuation: String,
) -> Result<PortfolioDto, AppError> {
    iol(&state).portfolio(&valuation, chrono::Local::now().date_naive())
}

#[tauri::command(async)]
pub fn iol_repo_activities(
    state: State<'_, AppState>,
    month: String,
) -> Result<Vec<RepoActivityDto>, AppError> {
    iol(&state).repo_activities(&month)
}

#[tauri::command(async)]
pub fn iol_repo_cauciones(
    state: State<'_, AppState>,
    month: String,
) -> Result<Vec<RepoCaucionDto>, AppError> {
    iol(&state).repo_cauciones(&month)
}

#[tauri::command(async)]
pub fn get_iol_rate_alert(state: State<'_, AppState>) -> Result<RateAlertDto, AppError> {
    let connection = database::open(&state.database_path)?;
    Ok(get_rate_alert(&connection, &SETTINGS)?)
}

#[tauri::command(async)]
pub fn set_iol_rate_alert(
    state: State<'_, AppState>,
    enabled: bool,
    threshold: String,
) -> Result<RateAlertDto, AppError> {
    let connection = database::open(&state.database_path)?;
    let alert = set_rate_alert(&connection, &SETTINGS, enabled, &threshold)?;
    state.iol_alerts.reset();
    Ok(alert)
}

/// Revisa las tasas en pesos y avisa con una notificación de Windows cuando
/// un plazo alcanza la TNA mínima. Devuelve los plazos que la alcanzan.
#[tauri::command(async)]
pub fn iol_check_rate_alert(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Vec<RepoRateDto>, AppError> {
    let (enabled, threshold) = alert_threshold(&state)?;
    let Some(threshold) = threshold.filter(|_| enabled) else {
        return Ok(Vec::new());
    };
    let status = iol(&state).status()?;
    if !status.connected && !status.remembered {
        return Ok(Vec::new());
    }
    let mut rates = iol(&state).repo_rates("ARS")?;
    mark_alerts(&mut rates, Some(threshold));
    let fresh = state.iol_alerts.new_hits(&rates);
    if !fresh.is_empty() {
        let (title, body) = alert_message(&fresh, threshold);
        // Si Windows no puede mostrarla, el resaltado en la app sigue funcionando.
        let _ = app.notification().builder().title(title).body(body).show();
    }
    Ok(rates.into_iter().filter(|rate| rate.above_alert).collect())
}
