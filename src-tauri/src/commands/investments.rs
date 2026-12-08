use rusqlite::Connection;
use tauri::State;

use crate::AppState;
use crate::application::error::AppError;
use crate::application::investment_dtos::{
    AnnualSummaryDto, CreateInvestmentInputDto, CurrentFeeRatesDto, ExportAnnualSummaryResultDto,
    FeeRatesDto, InvestmentPreviewDto, InvestmentSummaryDto, MonthlySummaryDto,
    UpdateInvestmentInputDto, parse_currency_code, parse_investment_id,
};
use crate::application::investment_pdf::AnnualDocument;
use crate::application::investment_queries;
use crate::application::investment_repository::{InvestmentId, InvestmentRepository};
use crate::application::investment_use_cases::{CreateInvestmentInput, UpdateInvestmentInput};
use crate::application::service_repository::ServiceRepository;
use crate::domain::error::DomainError;
use crate::domain::fee_rates::FeeRates;
use crate::infrastructure::database;
use crate::infrastructure::investment_repository::SqliteInvestmentRepository;
use crate::infrastructure::pdf_renderer;
use crate::infrastructure::service_repository::SqliteServiceRepository;

const INVESTMENT_REPOSITORY: SqliteInvestmentRepository = SqliteInvestmentRepository;
const SERVICE_REPOSITORY: SqliteServiceRepository = SqliteServiceRepository;

fn map_investment_error(error: DomainError) -> AppError {
    match error {
        DomainError::NotFound => {
            AppError::new("not_found", "No se encontró la inversión solicitada.").with_field("id")
        }
        other => AppError::from(other),
    }
}

fn create_investment_with<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    dto: CreateInvestmentInputDto,
) -> Result<InvestmentSummaryDto, AppError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let input = CreateInvestmentInput::try_from(dto).map_err(map_investment_error)?;
    let details = investment_queries::create_investment_details(
        connection,
        service_repository,
        investment_repository,
        input,
    )
    .map_err(map_investment_error)?;

    InvestmentSummaryDto::try_from(&details).map_err(map_investment_error)
}

fn update_investment_with<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    id: InvestmentId,
    dto: UpdateInvestmentInputDto,
) -> Result<InvestmentSummaryDto, AppError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let input = UpdateInvestmentInput::try_from(dto).map_err(map_investment_error)?;
    let details = investment_queries::update_investment_details(
        connection,
        service_repository,
        investment_repository,
        id,
        input,
    )
    .map_err(map_investment_error)?;

    InvestmentSummaryDto::try_from(&details).map_err(map_investment_error)
}

fn preview_investment_with<I>(
    connection: &Connection,
    investment_repository: &I,
    id: Option<InvestmentId>,
    dto: CreateInvestmentInputDto,
) -> Result<InvestmentPreviewDto, AppError>
where
    I: InvestmentRepository + ?Sized,
{
    let input = CreateInvestmentInput::try_from(dto).map_err(map_investment_error)?;
    investment_queries::preview_investment(connection, investment_repository, id, input)
        .map(|preview| InvestmentPreviewDto::from(&preview))
        .map_err(map_investment_error)
}

fn get_fee_rates_with<I>(
    connection: &Connection,
    repository: &I,
    currency_code: &str,
) -> Result<CurrentFeeRatesDto, AppError>
where
    I: InvestmentRepository + ?Sized,
{
    let currency = parse_currency_code(currency_code)?;
    Ok(repository.fee_rates(connection, currency)?.into())
}

fn set_fee_rates_with<I>(
    connection: &Connection,
    repository: &I,
    currency_code: &str,
    rates: FeeRatesDto,
) -> Result<CurrentFeeRatesDto, AppError>
where
    I: InvestmentRepository + ?Sized,
{
    let currency = parse_currency_code(currency_code)?;
    repository.set_fee_rates(connection, currency, FeeRates::try_from(rates)?)?;
    Ok(repository.fee_rates(connection, currency)?.into())
}

fn list_investments_by_month_with<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    month: String,
) -> Result<Vec<InvestmentSummaryDto>, AppError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let details = investment_queries::list_investment_details_by_month(
        connection,
        service_repository,
        investment_repository,
        month.as_str(),
    )
    .map_err(map_investment_error)?;

    details
        .iter()
        .map(InvestmentSummaryDto::try_from)
        .collect::<Result<Vec<_>, DomainError>>()
        .map_err(map_investment_error)
}

fn get_monthly_summary_with<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    month: String,
) -> Result<MonthlySummaryDto, AppError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let summary = investment_queries::get_monthly_summary(
        connection,
        service_repository,
        investment_repository,
        month.as_str(),
    )
    .map_err(map_investment_error)?;

    MonthlySummaryDto::try_from(&summary).map_err(map_investment_error)
}

fn get_annual_summary_with<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    year: String,
) -> Result<AnnualSummaryDto, AppError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let summary = investment_queries::get_annual_summary(
        connection,
        service_repository,
        investment_repository,
        year.as_str(),
    )
    .map_err(map_investment_error)?;

    AnnualSummaryDto::try_from(&summary).map_err(map_investment_error)
}

#[tauri::command]
pub fn create_investment(
    state: State<'_, AppState>,
    input: CreateInvestmentInputDto,
) -> Result<InvestmentSummaryDto, AppError> {
    let connection = database::open(&state.database_path)?;
    create_investment_with(
        &connection,
        &SERVICE_REPOSITORY,
        &INVESTMENT_REPOSITORY,
        input,
    )
}

#[tauri::command]
pub fn update_investment(
    state: State<'_, AppState>,
    id: String,
    input: UpdateInvestmentInputDto,
) -> Result<InvestmentSummaryDto, AppError> {
    let id = parse_id(&id)?;
    let connection = database::open(&state.database_path)?;
    update_investment_with(
        &connection,
        &SERVICE_REPOSITORY,
        &INVESTMENT_REPOSITORY,
        id,
        input,
    )
}

#[tauri::command]
pub fn preview_investment(
    state: State<'_, AppState>,
    id: Option<String>,
    input: CreateInvestmentInputDto,
) -> Result<InvestmentPreviewDto, AppError> {
    let id = id.as_deref().map(parse_id).transpose()?;
    let connection = database::open(&state.database_path)?;
    preview_investment_with(&connection, &INVESTMENT_REPOSITORY, id, input)
}

#[tauri::command]
pub fn get_fee_rates(
    state: State<'_, AppState>,
    currency_code: String,
) -> Result<CurrentFeeRatesDto, AppError> {
    let connection = database::open(&state.database_path)?;
    get_fee_rates_with(&connection, &INVESTMENT_REPOSITORY, &currency_code)
}

#[tauri::command]
pub fn set_fee_rates(
    state: State<'_, AppState>,
    currency_code: String,
    rates: FeeRatesDto,
) -> Result<CurrentFeeRatesDto, AppError> {
    let connection = database::open(&state.database_path)?;
    set_fee_rates_with(&connection, &INVESTMENT_REPOSITORY, &currency_code, rates)
}

#[tauri::command]
pub fn list_investments_by_month(
    state: State<'_, AppState>,
    month: String,
) -> Result<Vec<InvestmentSummaryDto>, AppError> {
    let connection = database::open(&state.database_path)?;
    list_investments_by_month_with(
        &connection,
        &SERVICE_REPOSITORY,
        &INVESTMENT_REPOSITORY,
        month,
    )
}

#[tauri::command]
pub fn get_monthly_summary(
    state: State<'_, AppState>,
    month: String,
) -> Result<MonthlySummaryDto, AppError> {
    let connection = database::open(&state.database_path)?;
    get_monthly_summary_with(
        &connection,
        &SERVICE_REPOSITORY,
        &INVESTMENT_REPOSITORY,
        month,
    )
}

#[tauri::command]
pub fn get_annual_summary(
    state: State<'_, AppState>,
    year: String,
) -> Result<AnnualSummaryDto, AppError> {
    let connection = database::open(&state.database_path)?;
    get_annual_summary_with(
        &connection,
        &SERVICE_REPOSITORY,
        &INVESTMENT_REPOSITORY,
        year,
    )
}

#[tauri::command]
pub fn delete_investment(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let id = parse_id(&id)?;
    let connection = database::open(&state.database_path)?;
    delete_investment_with(&connection, &INVESTMENT_REPOSITORY, id)
}

fn delete_investment_with<I>(
    connection: &Connection,
    repository: &I,
    id: InvestmentId,
) -> Result<(), AppError>
where
    I: InvestmentRepository + ?Sized,
{
    repository
        .delete(connection, id)
        .map_err(map_investment_error)
}

#[tauri::command]
pub fn clear_annual_investments(state: State<'_, AppState>, year: String) -> Result<u64, AppError> {
    let connection = database::open(&state.database_path)?;
    clear_annual_investments_with(&connection, &INVESTMENT_REPOSITORY, year.as_str())
}

fn clear_annual_investments_with<I>(
    connection: &Connection,
    repository: &I,
    year: &str,
) -> Result<u64, AppError>
where
    I: InvestmentRepository + ?Sized,
{
    investment_queries::clear_annual_investments(connection, repository, year)
        .map_err(map_investment_error)
}

fn build_annual_export(connection: &Connection, year: &str) -> Result<(u16, Vec<u8>), AppError> {
    let summary = investment_queries::get_annual_summary(
        connection,
        &SERVICE_REPOSITORY,
        &INVESTMENT_REPOSITORY,
        year,
    )
    .map_err(map_investment_error)?;
    let pdf = pdf_renderer::render_annual_pdf(&AnnualDocument::from(&summary))
        .map_err(map_investment_error)?;

    Ok((summary.year().year(), pdf))
}

#[tauri::command]
pub async fn export_annual_summary(
    state: State<'_, AppState>,
    year: String,
) -> Result<ExportAnnualSummaryResultDto, AppError> {
    let (year, pdf) = {
        let connection = database::open(&state.database_path)?;
        build_annual_export(&connection, year.as_str())?
    };
    let file = rfd::AsyncFileDialog::new()
        .set_title("Exportar ejercicio anual")
        .set_file_name(format!("cauciones-{year}.pdf"))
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

fn parse_id(value: &str) -> Result<InvestmentId, AppError> {
    parse_investment_id(value).map_err(map_investment_error)
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;
    use std::path::{Path, PathBuf};

    use tempfile::TempDir;

    use super::*;
    use crate::application::investment_dtos::CoverageOutcomeDto;
    use crate::application::investment_repository::InvestmentRecord;
    use crate::application::service_repository::{ServiceId, ServiceRecord};
    use crate::application::service_use_cases::{
        self, CreateServiceInput, DeleteConfirmation, DeleteServiceOutcome, FreezeServiceOutcome,
        ReactivateServiceOutcome, UpdateServiceInput,
    };
    use crate::domain::investment::{Investment, Month};
    use crate::domain::money::Currency;
    use crate::domain::service::{Service, ServiceStatus};

    struct FailingInvestmentRepository;

    impl FailingInvestmentRepository {
        fn error() -> DomainError {
            DomainError::persistence("repositorio de inversiones no disponible")
        }
    }

    impl InvestmentRepository for FailingInvestmentRepository {
        fn fee_rates(
            &self,
            _connection: &Connection,
            _currency: Currency,
        ) -> Result<crate::application::investment_repository::CurrentFeeRates, DomainError>
        {
            Err(Self::error())
        }

        fn set_fee_rates(
            &self,
            _connection: &Connection,
            _currency: Currency,
            _rates: crate::domain::fee_rates::FeeRates,
        ) -> Result<(), DomainError> {
            Err(Self::error())
        }

        fn insert(
            &self,
            _connection: &Connection,
            _investment: &Investment,
        ) -> Result<InvestmentRecord, DomainError> {
            Err(Self::error())
        }

        fn get(
            &self,
            _connection: &Connection,
            _id: InvestmentId,
        ) -> Result<InvestmentRecord, DomainError> {
            Err(Self::error())
        }

        fn update(
            &self,
            _connection: &Connection,
            _id: InvestmentId,
            _investment: &Investment,
        ) -> Result<InvestmentRecord, DomainError> {
            Err(Self::error())
        }

        fn delete(&self, _connection: &Connection, _id: InvestmentId) -> Result<(), DomainError> {
            Err(Self::error())
        }

        fn list_by_month(
            &self,
            _connection: &Connection,
            _month: Month,
        ) -> Result<Vec<InvestmentRecord>, DomainError> {
            Err(Self::error())
        }

        fn list_by_year_range(
            &self,
            _connection: &Connection,
            _start_month: Month,
            _end_month: Month,
        ) -> Result<Vec<InvestmentRecord>, DomainError> {
            Err(Self::error())
        }

        fn delete_by_year_range(
            &self,
            _connection: &Connection,
            _start_month: Month,
            _end_month: Month,
        ) -> Result<u64, DomainError> {
            Err(Self::error())
        }
    }

    struct FailingServiceRepository;

    impl FailingServiceRepository {
        fn error() -> DomainError {
            DomainError::persistence("repositorio de servicios no disponible")
        }
    }

    impl ServiceRepository for FailingServiceRepository {
        fn insert(
            &self,
            _connection: &Connection,
            _service: &Service,
        ) -> Result<ServiceRecord, DomainError> {
            Err(Self::error())
        }

        fn get(
            &self,
            _connection: &Connection,
            _id: ServiceId,
        ) -> Result<Option<ServiceRecord>, DomainError> {
            Err(Self::error())
        }

        fn update(
            &self,
            _connection: &Connection,
            _id: ServiceId,
            _service: &Service,
        ) -> Result<ServiceRecord, DomainError> {
            Err(Self::error())
        }

        fn delete(&self, _connection: &Connection, _id: ServiceId) -> Result<(), DomainError> {
            Err(Self::error())
        }

        fn set_status(
            &self,
            _connection: &Connection,
            _id: ServiceId,
            _status: ServiceStatus,
        ) -> Result<ServiceRecord, DomainError> {
            Err(Self::error())
        }

        fn list_active(&self, _connection: &Connection) -> Result<Vec<ServiceRecord>, DomainError> {
            Err(Self::error())
        }

        fn list_frozen(&self, _connection: &Connection) -> Result<Vec<ServiceRecord>, DomainError> {
            Err(Self::error())
        }
    }

    #[derive(Default)]
    struct CountingServiceRepository {
        list_active_calls: Cell<usize>,
    }

    impl ServiceRepository for CountingServiceRepository {
        fn insert(
            &self,
            connection: &Connection,
            service: &Service,
        ) -> Result<ServiceRecord, DomainError> {
            SqliteServiceRepository.insert(connection, service)
        }

        fn get(
            &self,
            connection: &Connection,
            id: ServiceId,
        ) -> Result<Option<ServiceRecord>, DomainError> {
            SqliteServiceRepository.get(connection, id)
        }

        fn update(
            &self,
            connection: &Connection,
            id: ServiceId,
            service: &Service,
        ) -> Result<ServiceRecord, DomainError> {
            SqliteServiceRepository.update(connection, id, service)
        }

        fn delete(&self, connection: &Connection, id: ServiceId) -> Result<(), DomainError> {
            SqliteServiceRepository.delete(connection, id)
        }

        fn set_status(
            &self,
            connection: &Connection,
            id: ServiceId,
            status: ServiceStatus,
        ) -> Result<ServiceRecord, DomainError> {
            SqliteServiceRepository.set_status(connection, id, status)
        }

        fn list_active(&self, connection: &Connection) -> Result<Vec<ServiceRecord>, DomainError> {
            self.list_active_calls.set(self.list_active_calls.get() + 1);
            SqliteServiceRepository.list_active(connection)
        }

        fn list_frozen(&self, connection: &Connection) -> Result<Vec<ServiceRecord>, DomainError> {
            SqliteServiceRepository.list_frozen(connection)
        }
    }

    fn database_path(directory: &TempDir) -> PathBuf {
        database::resolve_path(directory.path())
    }

    fn create_input(
        month: &str,
        currency_code: &str,
        capital: &str,
        tna: &str,
        term_days: &str,
        taxes: &str,
    ) -> CreateInvestmentInputDto {
        CreateInvestmentInputDto {
            month: month.to_owned(),
            currency_code: currency_code.to_owned(),
            capital: capital.to_owned(),
            tna: tna.to_owned(),
            term_days: term_days.to_owned(),
            taxes: Some(taxes.to_owned()),
        }
    }

    fn update_input(
        capital: &str,
        tna: &str,
        term_days: &str,
        taxes: &str,
    ) -> UpdateInvestmentInputDto {
        serde_json::from_value(serde_json::json!({
            "capital": capital,
            "tna": tna,
            "termDays": term_days,
            "taxes": taxes
        }))
        .unwrap()
    }

    fn create_at(
        path: &Path,
        dto: CreateInvestmentInputDto,
    ) -> Result<InvestmentSummaryDto, AppError> {
        let connection = database::open(path)?;
        create_investment_with(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            dto,
        )
    }

    fn update_at(
        path: &Path,
        id: &str,
        dto: UpdateInvestmentInputDto,
    ) -> Result<InvestmentSummaryDto, AppError> {
        let id = parse_id(id)?;
        let connection = database::open(path)?;
        update_investment_with(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            id,
            dto,
        )
    }

    fn list_at(path: &Path, month: &str) -> Result<Vec<InvestmentSummaryDto>, AppError> {
        let connection = database::open(path)?;
        list_investments_by_month_with(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            month.to_owned(),
        )
    }

    fn summary_at(path: &Path, month: &str) -> Result<MonthlySummaryDto, AppError> {
        let connection = database::open(path)?;
        get_monthly_summary_with(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            month.to_owned(),
        )
    }

    fn annual_summary_at(path: &Path, year: &str) -> Result<AnnualSummaryDto, AppError> {
        let connection = database::open(path)?;
        get_annual_summary_with(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            year.to_owned(),
        )
    }

    fn create_service_at(
        path: &Path,
        name: &str,
        currency: Currency,
        total_cost: &str,
        shared_people_count: u32,
    ) -> ServiceRecord {
        let connection = database::open(path).unwrap();
        let input = CreateServiceInput {
            name: name.to_owned(),
            total_cost: total_cost.to_owned(),
            currency,
            shared_people_count,
            notes: None,
            details: Default::default(),
        };
        service_use_cases::create_service(&connection, &SERVICE_REPOSITORY, input).unwrap()
    }

    fn update_service_at(
        path: &Path,
        id: ServiceId,
        name: &str,
        total_cost: &str,
        shared_people_count: u32,
    ) {
        let connection = database::open(path).unwrap();
        let input = UpdateServiceInput {
            name: name.to_owned(),
            total_cost: total_cost.to_owned(),
            shared_people_count,
            notes: None,
            details: Default::default(),
        };
        service_use_cases::update_service(&connection, &SERVICE_REPOSITORY, id, input).unwrap();
    }

    fn delete_service_at(path: &Path, id: ServiceId) {
        let connection = database::open(path).unwrap();
        let outcome = service_use_cases::delete_service(
            &connection,
            &SERVICE_REPOSITORY,
            id,
            DeleteConfirmation::Confirmed,
        )
        .unwrap();
        assert!(matches!(outcome, DeleteServiceOutcome::Deleted));
    }

    fn freeze_service_at(path: &Path, id: ServiceId) {
        let connection = database::open(path).unwrap();
        let outcome =
            service_use_cases::freeze_service(&connection, &SERVICE_REPOSITORY, id).unwrap();
        assert!(matches!(outcome, FreezeServiceOutcome::Frozen(_)));
    }

    fn reactivate_service_at(path: &Path, id: ServiceId) {
        let connection = database::open(path).unwrap();
        let outcome =
            service_use_cases::reactivate_service(&connection, &SERVICE_REPOSITORY, id).unwrap();
        assert!(matches!(outcome, ReactivateServiceOutcome::Reactivated(_)));
    }

    #[test]
    fn crear_inversion_devuelve_origen_y_derivados_con_estados() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        create_service_at(&path, "Luz", Currency::Ars, "100,00", 1);

        let summary = create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();

        assert_eq!(summary.record.month, "2026-03");
        assert_eq!(summary.record.currency_code, "ARS");
        assert_eq!(summary.record.capital.minor_units, "36500");
        assert_eq!(summary.record.tna, "100,00");
        assert_eq!(summary.record.term_days, 365);
        assert_eq!(summary.record.taxes.as_ref().unwrap().minor_units, "6500");
        assert_eq!(summary.derived.monthly_expenses.numerator_minor, "10000");
        assert_eq!(summary.derived.monthly_expenses.denominator, "1");

        let gross = &summary.derived.gross_yield;
        assert_eq!(gross.numerator_minor, "36500");
        assert_eq!(gross.denominator, "1");

        let net = &summary.derived.net_yield;
        assert_eq!(net.numerator_minor, "30000");

        assert_eq!(summary.derived.coverage, CoverageOutcomeDto::Covered);
    }

    #[test]
    fn editar_inversion_recalcula_y_conserva_moneda() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let created = create_at(
            &path,
            create_input("2026-03", "USD", "365,00", "100", "365", "65,00"),
        )
        .unwrap();

        let updated = update_at(
            &path,
            &created.record.id,
            update_input("730,00", "100", "365", "65,00"),
        )
        .unwrap();

        assert_eq!(updated.record.id, created.record.id);
        assert_eq!(updated.record.currency_code, "USD");
        assert_eq!(updated.record.month, "2026-03");
        assert_eq!(updated.record.capital.minor_units, "73000");
        assert_eq!(updated.derived.gross_yield.numerator_minor, "73000");
        assert_eq!(updated.derived.net_yield.numerator_minor, "66500");
    }

    #[test]
    fn listar_por_mes_incluye_derivados_y_filtra_otros_meses() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let first = create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();
        let second = create_at(
            &path,
            create_input("2026-03", "ARS", "730,00", "100", "365", "65,00"),
        )
        .unwrap();
        create_at(
            &path,
            create_input("2026-04", "ARS", "100,00", "10", "30", "0,00"),
        )
        .unwrap();

        let records = list_at(&path, "2026-03").unwrap();

        assert_eq!(
            records
                .iter()
                .map(|item| item.record.id.clone())
                .collect::<Vec<_>>(),
            vec![first.record.id, second.record.id]
        );
        assert!(records.iter().all(|item| item.record.month == "2026-03"));
    }

    #[test]
    fn errores_de_validacion_conservan_campo_en_camel_case() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);

        let currency_error = create_at(
            &path,
            create_input("2026-03", "EUR", "100,00", "25", "30", "0"),
        )
        .unwrap_err();
        let month_error =
            create_at(&path, create_input("", "ARS", "100,00", "25", "30", "0")).unwrap_err();
        let capital_error = create_at(
            &path,
            create_input("2026-03", "ARS", "-1,00", "25", "30", "0"),
        )
        .unwrap_err();
        let taxes_error = create_at(
            &path,
            create_input("2026-03", "ARS", "100,00", "25", "30", "-1,00"),
        )
        .unwrap_err();
        let tna_error = create_at(
            &path,
            create_input("2026-03", "ARS", "100,00", "treinta", "30", "0"),
        )
        .unwrap_err();
        let term_error = create_at(
            &path,
            create_input("2026-03", "ARS", "100,00", "25", "30,5", "0"),
        )
        .unwrap_err();

        assert_eq!(currency_error.code, "validation");
        assert_eq!(currency_error.field.as_deref(), Some("currencyCode"));
        assert_eq!(month_error.field.as_deref(), Some("month"));
        assert_eq!(capital_error.field.as_deref(), Some("capital"));
        assert_eq!(taxes_error.field.as_deref(), Some("taxes"));
        assert_eq!(tna_error.field.as_deref(), Some("tna"));
        assert_eq!(term_error.field.as_deref(), Some("termDays"));
    }

    #[test]
    fn update_command_rechaza_payload_con_month_y_preserva_registro() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let _created = create_at(
            &path,
            create_input("2026-03", "ARS", "100,00", "25", "30", "0"),
        )
        .unwrap();

        let error = serde_json::from_value::<UpdateInvestmentInputDto>(serde_json::json!({
            "month": "2026-04",
            "capital": "200,00",
            "tna": "30",
            "termDays": "30",
            "taxes": "0"
        }))
        .unwrap_err()
        .to_string();

        assert!(error.contains("El mes de la inversión no puede modificarse."));

        let loaded = list_unique_summary(&path);
        assert_eq!(loaded.record.month, "2026-03");
        assert_eq!(loaded.record.capital.minor_units, "10000");
    }

    #[test]
    fn update_command_acepta_payload_sin_month_y_preserva_mes_original() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let created = create_at(
            &path,
            create_input("2026-03", "ARS", "100,00", "25", "30", "0"),
        )
        .unwrap();

        let updated = update_at(
            &path,
            &created.record.id,
            update_input("200,00", "30", "45", "10,00"),
        )
        .unwrap();

        assert_eq!(updated.record.month, "2026-03");
        assert_eq!(updated.record.capital.minor_units, "20000");
        assert_eq!(updated.record.tna, "30,00");
        assert_eq!(updated.record.term_days, 45);
        assert_eq!(updated.record.taxes.as_ref().unwrap().minor_units, "1000");

        let loaded = list_unique_summary(&path);
        assert_eq!(loaded.record.month, "2026-03");
        assert_eq!(loaded.record.capital.minor_units, "20000");
    }
    #[test]
    fn identificador_invalido_e_inexistente_devuelve_campo_id() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let valid_id = "00000000-0000-4000-8000-000000000001";

        let malformed =
            update_at(&path, "no-uuid", update_input("100,00", "25", "30", "0")).unwrap_err();
        let missing =
            update_at(&path, valid_id, update_input("100,00", "25", "30", "0")).unwrap_err();

        assert_eq!(malformed.code, "validation");
        assert_eq!(malformed.field.as_deref(), Some("id"));
        assert_eq!(missing.code, "not_found");
        assert_eq!(missing.field.as_deref(), Some("id"));
    }

    #[test]
    fn mes_invalido_en_listado_devuelve_campo_month() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);

        let error = list_at(&path, "2026/03").unwrap_err();

        assert_eq!(error.code, "validation");
        assert_eq!(error.field.as_deref(), Some("month"));
    }

    #[test]
    fn fallo_al_derivar_no_persiste_el_alta() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let connection = database::open(&path).unwrap();

        let error = create_investment_with(
            &connection,
            &FailingServiceRepository,
            &INVESTMENT_REPOSITORY,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap_err();

        assert_eq!(error.code, "persistence");
        drop(connection);

        let connection = database::open(&path).unwrap();
        let records = INVESTMENT_REPOSITORY
            .list_by_month(&connection, Month::parse("2026-03").unwrap())
            .unwrap();
        assert!(records.is_empty());
    }

    #[test]
    fn fallo_al_derivar_no_persiste_la_edicion() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let created = create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();
        let id = parse_id(&created.record.id).unwrap();
        let connection = database::open(&path).unwrap();

        let error = update_investment_with(
            &connection,
            &FailingServiceRepository,
            &INVESTMENT_REPOSITORY,
            id,
            update_input("730,00", "100", "365", "65,00"),
        )
        .unwrap_err();

        assert_eq!(error.code, "persistence");
        drop(connection);

        let records = list_at(&path, "2026-03").unwrap();
        assert_eq!(records.len(), 1);
        assert_eq!(records[0].record.id, created.record.id);
        assert_eq!(records[0].record.month, created.record.month);
        assert_eq!(
            records[0].record.capital.minor_units,
            created.record.capital.minor_units
        );
    }

    #[test]
    fn errores_de_persistencia_no_reciben_campo_artificial() {
        let connection = database::open_in_memory().unwrap();
        let id = InvestmentId::parse("00000000-0000-4000-8000-000000000001").unwrap();
        let investment = Investment::new("2026-03", "365,00", "100", "365", "65,00").unwrap();
        INVESTMENT_REPOSITORY
            .insert(&connection, &investment)
            .unwrap();

        let errors = [
            create_investment_with(
                &connection,
                &SERVICE_REPOSITORY,
                &FailingInvestmentRepository,
                create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
            )
            .unwrap_err(),
            update_investment_with(
                &connection,
                &SERVICE_REPOSITORY,
                &FailingInvestmentRepository,
                id,
                update_input("730,00", "100", "365", "65,00"),
            )
            .unwrap_err(),
            list_investments_by_month_with(
                &connection,
                &SERVICE_REPOSITORY,
                &FailingInvestmentRepository,
                "2026-03".to_owned(),
            )
            .unwrap_err(),
            list_investments_by_month_with(
                &connection,
                &FailingServiceRepository,
                &INVESTMENT_REPOSITORY,
                "2026-03".to_owned(),
            )
            .unwrap_err(),
            get_monthly_summary_with(
                &connection,
                &SERVICE_REPOSITORY,
                &FailingInvestmentRepository,
                "2026-03".to_owned(),
            )
            .unwrap_err(),
            get_monthly_summary_with(
                &connection,
                &FailingServiceRepository,
                &INVESTMENT_REPOSITORY,
                "2026-03".to_owned(),
            )
            .unwrap_err(),
        ];

        for error in errors {
            assert_eq!(error.code, "persistence");
            assert!(error.field.is_none());
        }
    }

    fn list_unique_summary(path: &Path) -> InvestmentSummaryDto {
        let mut records = list_at(path, "2026-03").unwrap();
        assert_eq!(records.len(), 1);
        let summary = records.remove(0);
        let repeated = list_at(path, "2026-03").unwrap();
        assert_eq!(repeated.len(), 1);
        assert_eq!(repeated[0], summary);
        summary
    }

    fn assert_monthly_expenses_match_service_totals(
        summary: &MonthlySummaryDto,
        currency_code: &str,
    ) {
        let expected = match currency_code {
            "ARS" => &summary.service_totals.ars.user_share,
            "USD" => &summary.service_totals.usd.user_share,
            other => panic!("moneda no soportada en la prueba: {other}"),
        };

        let matching: Vec<_> = summary
            .investments
            .iter()
            .filter(|investment| investment.record.currency_code == currency_code)
            .collect();
        assert!(
            !matching.is_empty(),
            "la prueba requiere al menos una inversión en {currency_code}"
        );

        for investment in matching {
            assert_eq!(
                &investment.derived.monthly_expenses, expected,
                "gastos del mes inconsistentes para la inversión {} en {currency_code}",
                investment.record.id
            );
        }
    }

    fn assert_yields(summary: &InvestmentSummaryDto) {
        assert_eq!(summary.record.month, "2026-03");
        assert_eq!(summary.record.currency_code, "ARS");
        assert_eq!(summary.record.capital.minor_units, "36500");

        let gross = &summary.derived.gross_yield;
        assert_eq!(gross.numerator_minor, "36500");
        assert_eq!(gross.denominator, "1");
        assert_eq!(gross.currency_code, "ARS");

        let net = &summary.derived.net_yield;
        assert_eq!(net.numerator_minor, "30000");
        assert_eq!(net.denominator, "1");
        assert_eq!(net.currency_code, "ARS");
    }

    fn assert_expenses(summary: &InvestmentSummaryDto, numerator: &str, denominator: &str) {
        let expenses = &summary.derived.monthly_expenses;
        assert_eq!(expenses.numerator_minor, numerator);
        assert_eq!(expenses.denominator, denominator);
        assert_eq!(expenses.currency_code, "ARS");
    }

    fn assert_deficit(summary: &InvestmentSummaryDto, numerator: &str, denominator: &str) {
        match &summary.derived.coverage {
            CoverageOutcomeDto::Deficit { amount } => {
                assert_eq!(amount.numerator_minor, numerator);
                assert_eq!(amount.denominator, denominator);
                assert_eq!(amount.currency_code, "ARS");
            }
            other => panic!("se esperaba déficit, se obtuvo {other:?}"),
        }
    }

    fn table_columns(connection: &Connection, table: &str) -> Vec<String> {
        let query = format!("PRAGMA table_info({table})");
        let mut statement = connection.prepare(&query).unwrap();
        statement
            .query_map([], |row| row.get::<_, String>(1))
            .unwrap()
            .collect::<Result<Vec<_>, _>>()
            .unwrap()
    }

    fn assert_no_derived_persistence(path: &Path) {
        let connection = database::open(path).unwrap();
        let investment_columns = table_columns(&connection, "investment");
        for forbidden in ["monthly_expenses", "gross_yield", "net_yield", "coverage"] {
            assert!(!investment_columns.iter().any(|column| column == forbidden));
        }
        let service_columns = table_columns(&connection, "service");
        assert!(!service_columns.iter().any(|column| column == "my_share"));

        let investment_count: i64 = connection
            .query_row("SELECT COUNT(*) FROM investment", [], |row| row.get(0))
            .unwrap();
        assert_eq!(investment_count, 1);
        let service_count: i64 = connection
            .query_row("SELECT COUNT(*) FROM service", [], |row| row.get(0))
            .unwrap();
        assert_eq!(service_count, 1);
    }

    #[test]
    fn los_cambios_de_servicios_recalculan_gastos_y_cobertura_de_inversiones() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);

        create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();

        let main_service = create_service_at(&path, "Principal", Currency::Ars, "100,00", 1);
        let summary = list_unique_summary(&path);
        assert_yields(&summary);
        assert_expenses(&summary, "10000", "1");
        assert_eq!(summary.derived.coverage, CoverageOutcomeDto::Covered);

        update_service_at(&path, main_service.id(), "Principal", "1000,00", 3);
        let summary = list_unique_summary(&path);
        assert_yields(&summary);
        assert_expenses(&summary, "100000", "3");
        assert_deficit(&summary, "10000", "3");

        let auxiliary_service = create_service_at(&path, "Auxiliar", Currency::Ars, "50,00", 1);
        let summary = list_unique_summary(&path);
        assert_yields(&summary);
        assert_expenses(&summary, "115000", "3");
        assert_deficit(&summary, "25000", "3");

        delete_service_at(&path, auxiliary_service.id());
        let summary = list_unique_summary(&path);
        assert_yields(&summary);
        assert_expenses(&summary, "100000", "3");
        assert_deficit(&summary, "10000", "3");

        freeze_service_at(&path, main_service.id());
        let summary = list_unique_summary(&path);
        assert_yields(&summary);
        assert_expenses(&summary, "0", "1");
        assert_eq!(summary.derived.coverage, CoverageOutcomeDto::ZeroExpenses);

        reactivate_service_at(&path, main_service.id());
        let summary = list_unique_summary(&path);
        assert_yields(&summary);
        assert_expenses(&summary, "100000", "3");
        assert_deficit(&summary, "10000", "3");

        assert_no_derived_persistence(&path);
    }

    #[test]
    fn resumen_mensual_combina_totales_y_todas_las_inversiones_del_mes() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        create_service_at(&path, "Principal", Currency::Ars, "100,00", 3);
        create_service_at(&path, "Externa", Currency::Usd, "20,00", 2);
        let frozen = create_service_at(&path, "Congelada", Currency::Ars, "999,00", 1);
        freeze_service_at(&path, frozen.id());

        let ars_investment = create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();
        let usd_investment = create_at(
            &path,
            create_input("2026-03", "USD", "365,00", "100", "365", "65,00"),
        )
        .unwrap();
        create_at(
            &path,
            create_input("2026-04", "ARS", "100,00", "25", "30", "0,00"),
        )
        .unwrap();

        let summary = summary_at(&path, "2026-03").unwrap();
        let serialized = serde_json::to_value(&summary).unwrap();

        assert_eq!(serialized["month"], serde_json::json!("2026-03"));
        assert!(serialized["serviceTotals"].get("ars").is_some());
        assert_eq!(serialized["investments"].as_array().unwrap().len(), 2);
        assert_eq!(summary.month, "2026-03");
        assert_eq!(summary.service_totals.ars.total_cost.minor_units, "10000");
        assert_eq!(
            summary.service_totals.ars.user_share.numerator_minor,
            "10000"
        );
        assert_eq!(summary.service_totals.ars.user_share.denominator, "3");
        assert_eq!(summary.service_totals.usd.total_cost.minor_units, "2000");
        assert_eq!(
            summary.service_totals.usd.user_share.numerator_minor,
            "1000"
        );
        assert_eq!(summary.service_totals.usd.user_share.denominator, "1");

        assert_eq!(summary.investments.len(), 2);
        assert_eq!(
            summary
                .investments
                .iter()
                .map(|investment| investment.record.id.clone())
                .collect::<Vec<_>>(),
            vec![ars_investment.record.id, usd_investment.record.id]
        );
        assert!(
            summary
                .investments
                .iter()
                .all(|investment| investment.record.month == "2026-03")
        );

        let ars = summary
            .investments
            .iter()
            .find(|investment| investment.record.currency_code == "ARS")
            .unwrap();
        assert_eq!(ars.derived.monthly_expenses.numerator_minor, "10000");
        assert_eq!(ars.derived.monthly_expenses.denominator, "3");
        assert_eq!(ars.derived.monthly_expenses.currency_code, "ARS");

        let usd = summary
            .investments
            .iter()
            .find(|investment| investment.record.currency_code == "USD")
            .unwrap();
        assert_eq!(usd.derived.monthly_expenses.numerator_minor, "1000");
        assert_eq!(usd.derived.monthly_expenses.denominator, "1");
        assert_eq!(usd.derived.monthly_expenses.currency_code, "USD");
    }

    #[test]
    fn resumen_obtiene_totales_de_servicios_una_sola_vez() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        create_service_at(&path, "Principal", Currency::Ars, "100,00", 1);
        create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();
        create_at(
            &path,
            create_input("2026-03", "ARS", "730,00", "100", "365", "65,00"),
        )
        .unwrap();

        let connection = database::open(&path).unwrap();
        let counting = CountingServiceRepository::default();
        let summary = get_monthly_summary_with(
            &connection,
            &counting,
            &INVESTMENT_REPOSITORY,
            "2026-03".to_owned(),
        )
        .unwrap();

        assert_eq!(summary.investments.len(), 2);
        assert_eq!(counting.list_active_calls.get(), 1);
    }

    #[test]
    fn resumen_funciona_sin_servicios_ni_inversiones() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);

        let summary = summary_at(&path, "2026-03").unwrap();

        assert_eq!(summary.month, "2026-03");
        assert!(summary.investments.is_empty());
        assert_eq!(summary.service_totals.ars.total_cost.minor_units, "0");
        assert_eq!(summary.service_totals.ars.user_share.numerator_minor, "0");
        assert_eq!(summary.service_totals.usd.total_cost.minor_units, "0");
        assert_eq!(summary.service_totals.usd.user_share.numerator_minor, "0");
    }

    #[test]
    fn resumen_anual_serializa_ano_doce_meses_y_todos_los_campos() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        create_service_at(&path, "Principal", Currency::Ars, "100,00", 2);
        create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();

        let summary = annual_summary_at(&path, "2026").unwrap();
        let serialized = serde_json::to_value(&summary).unwrap();

        assert_eq!(serialized["year"], serde_json::json!("2026"));
        assert_eq!(serialized["months"].as_array().unwrap().len(), 12);
        assert_eq!(
            serialized["months"][0]["month"],
            serde_json::json!("2026-01")
        );
        assert!(
            serialized["months"][0]["investments"]
                .as_array()
                .unwrap()
                .is_empty()
        );
        assert_eq!(
            serialized["months"][2]["month"],
            serde_json::json!("2026-03")
        );
        assert_eq!(
            serialized["months"][2]["investments"]
                .as_array()
                .unwrap()
                .len(),
            1
        );
        let investment = &serialized["months"][2]["investments"][0];
        assert_eq!(investment["record"]["month"], serde_json::json!("2026-03"));
        assert_eq!(
            investment["record"]["currencyCode"],
            serde_json::json!("ARS")
        );
        assert_eq!(
            investment["record"]["capital"]["minorUnits"],
            serde_json::json!("36500")
        );
        assert!(investment["derived"].get("monthlyExpenses").is_some());
        assert!(serialized.get("serviceTotals").is_some());
    }

    #[test]
    fn resumen_anual_resume_las_cauciones_en_pesos() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        for (month, currency, tna) in [
            ("2026-01", "ARS", "100"),
            ("2026-01", "ARS", "50"),
            ("2026-02", "USD", "10"),
        ] {
            create_at(
                &path,
                create_input(month, currency, "365,00", tna, "365", "65,00"),
            )
            .unwrap();
        }
        let summary = || annual_summary_at(&path, "2026").unwrap();
        // Netos de enero: 300,00 y 117,50.
        let january = |summary: &AnnualSummaryDto| summary.months[0].result.clone().unwrap();
        let balance = |summary: &AnnualSummaryDto| {
            january(summary)
                .balance
                .map(|balance| balance.rounded_minor)
        };

        let without_expenses = summary();
        assert_eq!(without_expenses.average_tna.as_deref(), Some("75,00"));
        assert_eq!(january(&without_expenses).net_yield.rounded_minor, "41750");
        assert_eq!(balance(&without_expenses), None);
        assert!(without_expenses.months[1].result.is_none());

        create_service_at(&path, "Luz", Currency::Ars, "400,00", 1);
        assert_eq!(balance(&summary()).as_deref(), Some("1750"));

        create_service_at(&path, "Gas", Currency::Ars, "100,00", 1);
        assert_eq!(balance(&summary()).as_deref(), Some("-8250"));

        create_service_at(&path, "Hosting", Currency::Usd, "1,00", 1);
        let incompatible = summary();
        assert_eq!(balance(&incompatible), None);
        assert_eq!(
            january(&incompatible).coverage,
            CoverageOutcomeDto::IncompatibleCurrencies
        );
    }

    #[test]
    fn resumen_anual_propaga_error_de_formato_del_ano() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);

        let error = annual_summary_at(&path, "26").unwrap_err();

        assert_eq!(error.code, "validation");
        assert_eq!(error.field.as_deref(), Some("year"));
    }

    #[test]
    fn resumen_anual_propaga_error_del_repositorio_de_inversiones() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let connection = database::open(&path).unwrap();

        let error = get_annual_summary_with(
            &connection,
            &SERVICE_REPOSITORY,
            &FailingInvestmentRepository,
            "2026".to_owned(),
        )
        .unwrap_err();

        assert_eq!(error.code, "persistence");
        assert!(error.field.is_none());
    }

    #[test]
    fn exportar_repetidamente_no_modifica_los_datos() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        create_service_at(&path, "Principal", Currency::Ars, "100,00", 3);
        create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();
        let before = annual_summary_at(&path, "2026").unwrap();

        for _ in 0..2 {
            let connection = database::open(&path).unwrap();
            let changes = connection.total_changes();
            let (year, pdf) = build_annual_export(&connection, "2026").unwrap();
            assert_eq!(year, 2026);
            assert!(pdf.starts_with(b"%PDF-"));
            assert_eq!(connection.total_changes(), changes);
        }

        assert_eq!(annual_summary_at(&path, "2026").unwrap(), before);
    }

    #[test]
    fn exportar_con_ano_invalido_devuelve_campo_year() {
        let connection = database::open_in_memory().unwrap();

        let error = build_annual_export(&connection, "26").unwrap_err();

        assert_eq!(error.code, "validation");
        assert_eq!(error.field.as_deref(), Some("year"));
    }

    #[test]
    fn mes_invalido_en_resumen_devuelve_campo_month() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);

        let error = summary_at(&path, "2026/03").unwrap_err();

        assert_eq!(error.code, "validation");
        assert_eq!(error.field.as_deref(), Some("month"));
    }

    #[test]
    fn resumen_no_persiste_valores_derivados() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        create_service_at(&path, "Principal", Currency::Ars, "100,00", 3);
        create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();

        summary_at(&path, "2026-03").unwrap();

        assert_no_derived_persistence(&path);
    }

    #[test]
    fn gastos_del_mes_coinciden_con_gasto_personal_de_servicios_sin_otros_gastos() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        // v1: los servicios activos son la única fuente de gastos mensuales.
        create_service_at(&path, "Servicio compartido ARS", Currency::Ars, "100,00", 3);
        create_service_at(&path, "Servicio entero ARS", Currency::Ars, "50,00", 1);
        create_service_at(&path, "Servicio USD", Currency::Usd, "20,00", 2);
        let frozen = create_service_at(&path, "Congelado", Currency::Ars, "999,00", 1);
        freeze_service_at(&path, frozen.id());

        create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();
        create_at(
            &path,
            create_input("2026-03", "USD", "365,00", "100", "365", "65,00"),
        )
        .unwrap();

        let summary = summary_at(&path, "2026-03").unwrap();

        assert_eq!(
            summary.service_totals.ars.user_share.numerator_minor,
            "25000"
        );
        assert_eq!(summary.service_totals.ars.user_share.denominator, "3");
        assert_eq!(summary.service_totals.ars.user_share.currency_code, "ARS");
        assert_eq!(
            summary.service_totals.usd.user_share.numerator_minor,
            "1000"
        );
        assert_eq!(summary.service_totals.usd.user_share.denominator, "1");
        assert_eq!(summary.service_totals.usd.user_share.currency_code, "USD");

        assert_monthly_expenses_match_service_totals(&summary, "ARS");
        assert_monthly_expenses_match_service_totals(&summary, "USD");
    }

    #[test]
    fn eliminar_una_caucion_conserva_las_demas_y_las_tarifas() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        set_rates_at(&path, "ARS", rates("2,5")).unwrap();
        let [target, same_month, other_month] = ["2026-01", "2026-01", "2026-02"].map(|month| {
            create_at(
                &path,
                create_input(month, "ARS", "365,00", "100", "365", "65,00"),
            )
            .unwrap()
            .record
            .id
        });
        let connection = database::open(&path).unwrap();
        let rates_before = get_fee_rates_with(&connection, &INVESTMENT_REPOSITORY, "ARS").unwrap();
        let id = parse_id(&target).unwrap();

        delete_investment_with(&connection, &INVESTMENT_REPOSITORY, id).unwrap();

        let january = list_at(&path, "2026-01").unwrap();
        assert_eq!(january.len(), 1);
        assert_eq!(january[0].record.id, same_month);
        assert_eq!(list_at(&path, "2026-02").unwrap()[0].record.id, other_month);
        assert_eq!(
            serde_json::to_value(
                get_fee_rates_with(&connection, &INVESTMENT_REPOSITORY, "ARS").unwrap()
            )
            .unwrap(),
            serde_json::to_value(rates_before).unwrap()
        );

        let missing = delete_investment_with(&connection, &INVESTMENT_REPOSITORY, id).unwrap_err();
        assert_eq!(missing.code, "not_found");
        assert_eq!(missing.field.as_deref(), Some("id"));
        let failure =
            delete_investment_with(&connection, &FailingInvestmentRepository, id).unwrap_err();
        assert_eq!(failure.code, "persistence");
    }

    #[test]
    fn limpiar_ejercicio_devuelve_la_cantidad_y_conserva_los_demas() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        for month in ["2025-12", "2026-01", "2026-12"] {
            create_at(
                &path,
                create_input(month, "ARS", "365,00", "100", "365", "65,00"),
            )
            .unwrap();
        }
        let connection = database::open(&path).unwrap();

        for expected in [2, 0] {
            let deleted =
                clear_annual_investments_with(&connection, &INVESTMENT_REPOSITORY, "2026").unwrap();
            assert_eq!(
                serde_json::to_value(deleted).unwrap(),
                serde_json::json!(expected)
            );
        }

        assert_eq!(list_at(&path, "2025-12").unwrap().len(), 1);
    }

    #[test]
    fn limpiar_ejercicio_informa_errores_de_ano_y_de_persistencia() {
        let connection = database::open_in_memory().unwrap();

        let invalid =
            clear_annual_investments_with(&connection, &INVESTMENT_REPOSITORY, "26").unwrap_err();
        assert_eq!(invalid.code, "validation");
        assert_eq!(invalid.field.as_deref(), Some("year"));

        let failure =
            clear_annual_investments_with(&connection, &FailingInvestmentRepository, "2026")
                .unwrap_err();
        assert_eq!(failure.code, "persistence");
        assert!(failure.field.is_none());
    }

    #[test]
    fn resultado_de_exportacion_serializa_el_contrato_de_la_interfaz() {
        assert_eq!(
            serde_json::to_value(ExportAnnualSummaryResultDto::Exported {
                path: "cauciones-2026.pdf".to_owned()
            })
            .unwrap(),
            serde_json::json!({ "outcome": "exported", "path": "cauciones-2026.pdf" })
        );
        assert_eq!(
            serde_json::to_value(ExportAnnualSummaryResultDto::Cancelled).unwrap(),
            serde_json::json!({ "outcome": "cancelled" })
        );
    }

    #[test]
    fn mismos_datos_producen_los_mismos_resultados_sin_depender_del_orden() {
        let services = [
            ("Luz", Currency::Ars, "100,00", 3),
            ("Gas", Currency::Ars, "50,00", 7),
            ("Agua", Currency::Ars, "0,01", 2),
        ];
        let summary_with = |reversed: bool| {
            let directory = tempfile::tempdir().unwrap();
            let path = database_path(&directory);
            let mut ordered = services.to_vec();
            if reversed {
                ordered.reverse();
            }
            for (name, currency, cost, people) in ordered {
                create_service_at(&path, name, currency, cost, people);
            }
            create_at(
                &path,
                create_input("2026-03", "ARS", "1234,56", "33,33", "31", "7,89"),
            )
            .unwrap();

            let first = summary_at(&path, "2026-03").unwrap();
            for _ in 0..5 {
                assert_eq!(summary_at(&path, "2026-03").unwrap(), first);
            }
            (first.service_totals, first.investments[0].derived.clone())
        };

        assert_eq!(summary_with(false), summary_with(true));
    }

    #[test]
    fn cada_dato_de_origen_de_la_inversion_actualiza_los_derivados() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        create_service_at(&path, "Principal", Currency::Ars, "100,00", 1);
        let original = create_at(
            &path,
            create_input("2026-03", "ARS", "365,00", "100", "365", "65,00"),
        )
        .unwrap();

        // (capital, TNA, plazo, impuestos) -> (bruto, neto) en centavos.
        for (capital, tna, term_days, taxes, gross, net) in [
            ("730,00", "100", "365", "65,00", "73000", "66500"),
            ("365,00", "50", "365", "65,00", "18250", "11750"),
            ("365,00", "100", "730", "65,00", "73000", "66500"),
            ("365,00", "100", "365", "100,00", "36500", "26500"),
            ("365,00", "50", "365", "100,00", "18250", "8250"),
        ] {
            update_at(
                &path,
                &original.record.id,
                update_input(capital, tna, term_days, taxes),
            )
            .unwrap();

            let derived = list_unique_summary(&path).derived;
            let gross_yield = derived.gross_yield;
            let net_yield = derived.net_yield;
            assert_eq!(gross_yield.numerator_minor, gross);
            assert_eq!(gross_yield.denominator, "1");
            assert_eq!(net_yield.numerator_minor, net);
            assert_eq!(net_yield.denominator, "1");
        }
        assert_deficit(&list_unique_summary(&path), "1750", "1");

        update_at(
            &path,
            &original.record.id,
            update_input("365,00", "100", "365", "65,00"),
        )
        .unwrap();
        assert_eq!(list_unique_summary(&path).derived, original.derived);
    }

    fn automatic_input(currency_code: &str) -> CreateInvestmentInputDto {
        CreateInvestmentInputDto {
            taxes: None,
            ..create_input("2026-03", currency_code, "2500000", "24,5", "34", "0")
        }
    }

    fn rates(commission: &str) -> FeeRatesDto {
        FeeRatesDto {
            commission: commission.to_owned(),
            market_fee: "0,045".to_owned(),
            vat: "21".to_owned(),
        }
    }

    fn preview_at(
        path: &Path,
        id: Option<&str>,
        input: CreateInvestmentInputDto,
    ) -> InvestmentPreviewDto {
        let id = id.map(|id| parse_id(id).unwrap());
        preview_investment_with(
            &database::open(path).unwrap(),
            &INVESTMENT_REPOSITORY,
            id,
            input,
        )
        .unwrap()
    }

    fn set_rates_at(
        path: &Path,
        currency: &str,
        rates: FeeRatesDto,
    ) -> Result<CurrentFeeRatesDto, AppError> {
        set_fee_rates_with(
            &database::open(path).unwrap(),
            &INVESTMENT_REPOSITORY,
            currency,
            rates,
        )
    }

    #[test]
    fn vista_previa_muestra_el_desglose_sin_guardar_y_coincide_con_el_alta() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);

        let preview = preview_at(&path, None, automatic_input("ARS"));
        let breakdown = preview.breakdown.unwrap();

        assert_eq!(breakdown.rates.commission, "1,80");
        assert_eq!(breakdown.rates.market_fee, "0,045");
        assert_eq!(breakdown.rates.vat, "21,00");
        assert_eq!(breakdown.commission.rounded_minor, "419178");
        assert_eq!(preview.costs.rounded_minor, "559804");
        assert_eq!(preview.total_received.rounded_minor, "255145675");
        assert_eq!(preview.net_tna.as_deref(), Some("22,10"));
        assert!(list_at(&path, "2026-03").unwrap().is_empty());

        let created = create_at(&path, automatic_input("ARS")).unwrap();
        assert!(created.record.taxes.is_none());
        assert_eq!(created.derived.costs, preview.costs);
        assert_eq!(created.derived.net_yield, preview.net_yield);
        assert_eq!(list_unique_summary(&path), created);
    }

    #[test]
    fn cambiar_tarifas_afecta_solo_a_las_cauciones_nuevas() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let old = create_at(&path, automatic_input("ARS")).unwrap();

        let saved = set_rates_at(&path, "ARS", rates("3,6")).unwrap();
        assert_eq!(saved.rates.commission, "3,60");
        assert_eq!(list_unique_summary(&path), old);

        let mut doubled = automatic_input("ARS");
        doubled.capital = "5000000".to_owned();
        let edited_preview = preview_at(&path, Some(&old.record.id), doubled.clone());
        assert_eq!(edited_preview.breakdown.unwrap().rates.commission, "1,80");

        let new_preview = preview_at(&path, None, automatic_input("ARS"));
        assert_eq!(
            new_preview.breakdown.unwrap().commission.rounded_minor,
            "838356"
        );

        let edited = update_at(
            &path,
            &old.record.id,
            UpdateInvestmentInputDto {
                capital: doubled.capital,
                tna: doubled.tna,
                term_days: doubled.term_days,
                taxes: None,
            },
        )
        .unwrap();
        assert_eq!(edited.derived.costs.rounded_minor, "1119608");
    }

    #[test]
    fn ajustar_el_costo_y_volver_al_calculado_conserva_las_tarifas_originales() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let created = create_at(&path, automatic_input("ARS")).unwrap();
        set_rates_at(&path, "ARS", rates("9")).unwrap();

        let adjusted = update_at(
            &path,
            &created.record.id,
            update_input("2500000", "24,5", "34", "5598,05"),
        )
        .unwrap();
        assert_eq!(
            adjusted.record.taxes.as_ref().unwrap().minor_units,
            "559805"
        );
        assert_eq!(adjusted.derived.costs.rounded_minor, "559805");

        let restored = update_at(
            &path,
            &created.record.id,
            UpdateInvestmentInputDto {
                taxes: None,
                ..update_input("2500000", "24,5", "34", "0")
            },
        )
        .unwrap();
        assert_eq!(restored.derived.costs, created.derived.costs);
    }

    #[test]
    fn tarifas_por_moneda_se_verifican_al_guardarlas_y_validan_campos() {
        let directory = tempfile::tempdir().unwrap();
        let path = database_path(&directory);
        let get = |currency: &str| {
            get_fee_rates_with(
                &database::open(&path).unwrap(),
                &INVESTMENT_REPOSITORY,
                currency,
            )
        };

        assert!(get("ARS").unwrap().verified);
        assert!(!get("USD").unwrap().verified);
        assert_eq!(get("USD").unwrap().rates.commission, "0,40");

        let error = set_rates_at(&path, "USD", rates("-1")).unwrap_err();
        assert_eq!(error.field.as_deref(), Some("commission"));
        assert!(!get("USD").unwrap().verified);

        assert!(set_rates_at(&path, "USD", rates("0,5")).unwrap().verified);
        assert_eq!(get("ARS").unwrap().rates.commission, "1,80");
        assert_eq!(
            get("EUR").unwrap_err().field.as_deref(),
            Some("currencyCode")
        );
    }
}
