use tauri::State;
use wall_et_motor::commands::investments as motor;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::investment_dtos::{
    AnnualSummaryDto, CreateInvestmentInputDto, CurrentFeeRatesDto, ExportAnnualSummaryResultDto,
    FeeRatesDto, InvestmentPreviewDto, InvestmentSummaryDto, MonthlySummaryDto,
    UpdateInvestmentInputDto,
};

#[tauri::command]
pub fn create_investment(
    state: State<'_, AppState>,
    input: CreateInvestmentInputDto,
) -> Result<InvestmentSummaryDto, AppError> {
    motor::create_investment(&state.database_path, input)
}

#[tauri::command]
pub fn update_investment(
    state: State<'_, AppState>,
    id: String,
    input: UpdateInvestmentInputDto,
) -> Result<InvestmentSummaryDto, AppError> {
    motor::update_investment(&state.database_path, id, input)
}

#[tauri::command]
pub fn preview_investment(
    state: State<'_, AppState>,
    id: Option<String>,
    input: CreateInvestmentInputDto,
) -> Result<InvestmentPreviewDto, AppError> {
    motor::preview_investment(&state.database_path, id, input)
}

#[tauri::command]
pub fn get_fee_rates(
    state: State<'_, AppState>,
    currency_code: String,
) -> Result<CurrentFeeRatesDto, AppError> {
    motor::get_fee_rates(&state.database_path, currency_code)
}

#[tauri::command]
pub fn set_fee_rates(
    state: State<'_, AppState>,
    currency_code: String,
    rates: FeeRatesDto,
) -> Result<CurrentFeeRatesDto, AppError> {
    motor::set_fee_rates(&state.database_path, currency_code, rates)
}

#[tauri::command]
pub fn list_investments_by_month(
    state: State<'_, AppState>,
    month: String,
) -> Result<Vec<InvestmentSummaryDto>, AppError> {
    motor::list_investments_by_month(&state.database_path, month)
}

#[tauri::command]
pub fn get_monthly_summary(
    state: State<'_, AppState>,
    month: String,
) -> Result<MonthlySummaryDto, AppError> {
    motor::get_monthly_summary(&state.database_path, month)
}

#[tauri::command]
pub fn get_annual_summary(
    state: State<'_, AppState>,
    year: String,
) -> Result<AnnualSummaryDto, AppError> {
    motor::get_annual_summary(&state.database_path, year)
}

#[tauri::command]
pub fn delete_investment(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    motor::delete_investment(&state.database_path, id)
}

#[tauri::command]
pub fn clear_annual_investments(state: State<'_, AppState>, year: String) -> Result<u64, AppError> {
    motor::clear_annual_investments(&state.database_path, year)
}

#[tauri::command]
pub async fn export_annual_summary(
    state: State<'_, AppState>,
    year: String,
) -> Result<ExportAnnualSummaryResultDto, AppError> {
    let (name, pdf) = motor::annual_summary_pdf(&state.database_path, &year)?;
    let file = rfd::AsyncFileDialog::new()
        .set_title("Exportar ejercicio anual")
        .set_file_name(name)
        .add_filter("PDF", &["pdf"])
        .save_file()
        .await;

    let Some(file) = file else {
        return Ok(ExportAnnualSummaryResultDto::Cancelled);
    };

    file.write(&pdf).await.map_err(|error| {
        AppError::new(
            "persistence",
            format!("No se pudo guardar el PDF exportado: {error}"),
        )
    })?;

    Ok(ExportAnnualSummaryResultDto::Exported {
        path: file.path().display().to_string(),
    })
}
