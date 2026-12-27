use std::path::Path;

use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::Value;
use wall_et_motor::application::error::AppError;
use wall_et_motor::commands::{
    app_status, debit_cards, expense_split, investments, movements, services, settings,
};

/// Comandos disponibles en la web: todos menos los de InvertirOnline (D-063) y
/// la exportación, que devuelve un archivo.
pub const COMMANDS: [&str; 33] = [
    "get_app_status",
    "create_service",
    "update_service",
    "delete_service",
    "freeze_service",
    "reactivate_service",
    "list_frozen_services",
    "list_active_services",
    "get_service_totals",
    "get_service_overview",
    "create_investment",
    "update_investment",
    "preview_investment",
    "get_fee_rates",
    "set_fee_rates",
    "list_investments_by_month",
    "get_monthly_summary",
    "get_annual_summary",
    "delete_investment",
    "clear_annual_investments",
    "split_expenses",
    "list_debit_cards",
    "create_debit_card",
    "update_debit_card",
    "delete_debit_card",
    "get_movements_month",
    "create_movement",
    "update_movement",
    "delete_movement",
    "get_theme",
    "set_theme",
    "get_sound_enabled",
    "set_sound_enabled",
];

struct Args(Value);

impl Args {
    fn get<T: DeserializeOwned>(&self, name: &str) -> Result<T, AppError> {
        T::deserialize(self.0.get(name).unwrap_or(&Value::Null)).map_err(|error| {
            AppError::new(
                "invalid_arguments",
                format!("Argumento `{name}` inválido: {error}"),
            )
        })
    }
}

fn json(value: impl Serialize) -> Result<String, AppError> {
    serde_json::to_string(&value).map_err(|error| AppError::new("unknown", error.to_string()))
}

fn run(path: &Path, command: &str, args: &Args) -> Result<String, AppError> {
    match command {
        "get_app_status" => json(app_status::get_app_status(path)?),

        "create_service" => json(services::create_service(path, args.get("input")?)?),
        "update_service" => json(services::update_service(
            path,
            args.get("id")?,
            args.get("input")?,
        )?),
        "delete_service" => json(services::delete_service(
            path,
            args.get("id")?,
            args.get("confirmed")?,
        )?),
        "freeze_service" => json(services::freeze_service(path, args.get("id")?)?),
        "reactivate_service" => json(services::reactivate_service(path, args.get("id")?)?),
        "list_frozen_services" => json(services::list_frozen_services(path)?),
        "list_active_services" => json(services::list_active_services(path)?),
        "get_service_totals" => json(services::get_service_totals(path)?),
        "get_service_overview" => json(services::get_service_overview(path)?),

        "create_investment" => json(investments::create_investment(path, args.get("input")?)?),
        "update_investment" => json(investments::update_investment(
            path,
            args.get("id")?,
            args.get("input")?,
        )?),
        "preview_investment" => json(investments::preview_investment(
            path,
            args.get("id")?,
            args.get("input")?,
        )?),
        "get_fee_rates" => json(investments::get_fee_rates(path, args.get("currencyCode")?)?),
        "set_fee_rates" => json(investments::set_fee_rates(
            path,
            args.get("currencyCode")?,
            args.get("rates")?,
        )?),
        "list_investments_by_month" => json(investments::list_investments_by_month(
            path,
            args.get("month")?,
        )?),
        "get_monthly_summary" => json(investments::get_monthly_summary(path, args.get("month")?)?),
        "get_annual_summary" => json(investments::get_annual_summary(path, args.get("year")?)?),
        "delete_investment" => json(investments::delete_investment(path, args.get("id")?)?),
        "clear_annual_investments" => json(investments::clear_annual_investments(
            path,
            args.get("year")?,
        )?),

        "split_expenses" => json(expense_split::split_expenses(args.get("payments")?)?),

        "list_debit_cards" => json(debit_cards::list_debit_cards(path)?),
        "create_debit_card" => json(debit_cards::create_debit_card(path, args.get("input")?)?),
        "update_debit_card" => json(debit_cards::update_debit_card(
            path,
            args.get("id")?,
            args.get("input")?,
        )?),
        "delete_debit_card" => json(debit_cards::delete_debit_card(path, args.get("id")?)?),

        "get_movements_month" => json(movements::get_movements_month(
            path,
            args.get("month")?,
            args.get("hidden")?,
        )?),
        "create_movement" => json(movements::create_movement(path, args.get("input")?)?),
        "update_movement" => json(movements::update_movement(
            path,
            args.get("id")?,
            args.get("input")?,
        )?),
        "delete_movement" => json(movements::delete_movement(path, args.get("id")?)?),

        "get_theme" => json(settings::get_theme(path)?),
        "set_theme" => json(settings::set_theme(path, args.get("value")?)?),
        "get_sound_enabled" => json(settings::get_sound_enabled(path)?),
        "set_sound_enabled" => json(settings::set_sound_enabled(path, args.get("enabled")?)?),

        _ => Err(AppError::new(
            "unsupported",
            "Esta función no está disponible en la versión web.",
        )),
    }
}

fn error_json(error: AppError) -> String {
    serde_json::to_string(&error).unwrap_or(error.message)
}

pub fn invoke(path: &Path, command: &str, args: &str) -> Result<String, String> {
    let args = serde_json::from_str(args)
        .map(Args)
        .map_err(|error| error_json(AppError::new("invalid_arguments", error.to_string())))?;
    run(path, command, &args).map_err(error_json)
}

pub fn annual_summary_pdf(path: &Path, year: &str) -> Result<(String, Vec<u8>), String> {
    investments::annual_summary_pdf(path, year).map_err(error_json)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Un comando nuevo del escritorio tiene que estar en la web o ser de IOL.
    #[test]
    fn la_web_tiene_todos_los_comandos_del_escritorio_salvo_los_propios() {
        let desktop = include_str!("../../../src/lib.rs");
        let handlers = desktop
            .split("generate_handler![")
            .nth(1)
            .and_then(|text| text.split(']').next())
            .unwrap();
        let expected: Vec<&str> = handlers
            .split(',')
            .filter_map(|path| path.trim().strip_prefix("commands::"))
            .filter(|path| !path.starts_with("iol::"))
            .filter_map(|path| path.rsplit("::").next())
            .filter(|name| *name != "export_annual_summary")
            .collect();

        assert_eq!(expected, COMMANDS);
    }

    #[test]
    fn cada_comando_de_la_lista_existe() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("prueba.sqlite3");
        for command in COMMANDS {
            if let Err(error) = invoke(&path, command, "{}") {
                assert!(!error.contains("unsupported"), "{command}: {error}");
            }
        }
    }

    #[test]
    fn iol_no_esta_disponible_y_los_errores_conservan_el_campo() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("prueba.sqlite3");

        assert!(
            invoke(&path, "iol_status", "{}")
                .unwrap_err()
                .contains("unsupported")
        );
        let error = invoke(&path, "set_theme", r#"{"value":"sepia"}"#).unwrap_err();
        assert!(error.contains(r#""field":"theme""#), "{error}");
        assert!(
            invoke(&path, "set_theme", "{}")
                .unwrap_err()
                .contains("invalid_arguments")
        );
    }
}
