use tauri::State;
use wall_et_motor::commands::services as motor;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::service_dtos::{
    CreateServiceInputDto, DeleteServiceResultDto, ServiceMutationResultDto, ServiceOverviewDto,
    ServiceRecordDto, ServiceTotalsDto, UpdateServiceInputDto,
};

#[tauri::command]
pub fn create_service(
    state: State<'_, AppState>,
    input: CreateServiceInputDto,
) -> Result<ServiceRecordDto, AppError> {
    motor::create_service(&state.database_path, input)
}

#[tauri::command]
pub fn update_service(
    state: State<'_, AppState>,
    id: String,
    input: UpdateServiceInputDto,
) -> Result<ServiceRecordDto, AppError> {
    motor::update_service(&state.database_path, id, input)
}

#[tauri::command]
pub fn delete_service(
    state: State<'_, AppState>,
    id: String,
    confirmed: bool,
) -> Result<DeleteServiceResultDto, AppError> {
    motor::delete_service(&state.database_path, id, confirmed)
}

#[tauri::command]
pub fn freeze_service(
    state: State<'_, AppState>,
    id: String,
) -> Result<ServiceMutationResultDto, AppError> {
    motor::freeze_service(&state.database_path, id)
}

#[tauri::command]
pub fn reactivate_service(
    state: State<'_, AppState>,
    id: String,
) -> Result<ServiceMutationResultDto, AppError> {
    motor::reactivate_service(&state.database_path, id)
}

#[tauri::command]
pub fn list_frozen_services(state: State<'_, AppState>) -> Result<Vec<ServiceRecordDto>, AppError> {
    motor::list_frozen_services(&state.database_path)
}

#[tauri::command]
pub fn list_active_services(state: State<'_, AppState>) -> Result<Vec<ServiceRecordDto>, AppError> {
    motor::list_active_services(&state.database_path)
}

#[tauri::command]
pub fn get_service_totals(state: State<'_, AppState>) -> Result<ServiceTotalsDto, AppError> {
    motor::get_service_totals(&state.database_path)
}

#[tauri::command]
pub fn get_service_overview(state: State<'_, AppState>) -> Result<ServiceOverviewDto, AppError> {
    motor::get_service_overview(&state.database_path)
}
