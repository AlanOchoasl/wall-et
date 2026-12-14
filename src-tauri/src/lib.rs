pub mod application;
pub mod commands;
pub mod domain;
pub mod infrastructure;

use std::path::PathBuf;

use tauri::Manager;

pub struct AppState {
    pub database_path: PathBuf,
    /// Tokens de InvertirOnline, solo en memoria (D-055).
    pub iol_session: application::iol::IolSession,
    pub iol_http: infrastructure::iol_http::UreqHttp,
    /// Plazos que ya avisaron por superar la TNA mínima (D-056).
    pub iol_alerts: application::iol_data::AlertMemory,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            let data_dir = app.path().app_data_dir()?;
            let database_path = infrastructure::database::resolve_path(&data_dir);
            infrastructure::database::open(&database_path)?;
            app.manage(AppState {
                database_path,
                iol_session: application::iol::IolSession::default(),
                iol_http: infrastructure::iol_http::UreqHttp::default(),
                iol_alerts: application::iol_data::AlertMemory::default(),
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_status::get_app_status,
            commands::services::create_service,
            commands::services::update_service,
            commands::services::delete_service,
            commands::services::freeze_service,
            commands::services::reactivate_service,
            commands::services::list_frozen_services,
            commands::services::list_active_services,
            commands::services::get_service_totals,
            commands::services::get_service_overview,
            commands::investments::create_investment,
            commands::investments::update_investment,
            commands::investments::preview_investment,
            commands::investments::get_fee_rates,
            commands::investments::set_fee_rates,
            commands::investments::list_investments_by_month,
            commands::investments::get_monthly_summary,
            commands::investments::get_annual_summary,
            commands::investments::delete_investment,
            commands::investments::clear_annual_investments,
            commands::investments::export_annual_summary,
            commands::expense_split::split_expenses,
            commands::debit_cards::list_debit_cards,
            commands::debit_cards::create_debit_card,
            commands::debit_cards::update_debit_card,
            commands::debit_cards::delete_debit_card,
            commands::iol::iol_status,
            commands::iol::iol_connect,
            commands::iol::iol_disconnect,
            commands::iol::iol_balances,
            commands::iol::iol_repo_rates,
            commands::iol::iol_portfolio,
            commands::iol::iol_repo_activities,
            commands::iol::iol_repo_cauciones,
            commands::iol::get_iol_rate_alert,
            commands::iol::set_iol_rate_alert,
            commands::iol::iol_check_rate_alert,
            commands::movements::get_movements_month,
            commands::movements::create_movement,
            commands::movements::update_movement,
            commands::movements::delete_movement,
            commands::settings::get_theme,
            commands::settings::set_theme,
            commands::settings::get_sound_enabled,
            commands::settings::set_sound_enabled,
            commands::terminal::open_terminal
        ])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
