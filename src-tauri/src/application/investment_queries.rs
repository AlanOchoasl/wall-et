use rusqlite::Connection;

use crate::application::investment_repository::{
    InvestmentId, InvestmentRecord, InvestmentRepository,
};
use crate::application::investment_use_cases::{
    self, CreateInvestmentInput, UpdateInvestmentInput,
};
use crate::application::monthly_expenses::get_service_totals;
use crate::application::service_repository::ServiceRepository;
use crate::domain::calculations::definitive::DefinitiveCalculator;
use crate::domain::calculations::provisional::ProvisionalCalculator;
use crate::domain::calculations::{Coverage, FinancialCalculator, FinancialResult};
use crate::domain::error::DomainError;
use crate::domain::investment::{ExerciseYear, Investment, Month};
use crate::domain::money::ExactMoney;
use crate::domain::service_totals::ServiceTotals;

#[derive(Debug, Clone)]
pub struct FinancialResults<T> {
    pub definitive: FinancialResult<T>,
    pub provisional: FinancialResult<T>,
}

#[derive(Debug, Clone)]
pub struct InvestmentDerived {
    pub monthly_expenses: ExactMoney,
    pub gross_yield: FinancialResults<ExactMoney>,
    pub net_yield: FinancialResults<ExactMoney>,
    pub coverage: FinancialResults<Coverage>,
}

#[derive(Debug, Clone)]
pub struct InvestmentDetails {
    pub record: InvestmentRecord,
    pub derived: InvestmentDerived,
}

#[derive(Debug, Clone)]
pub struct MonthlySummary {
    month: Month,
    service_totals: ServiceTotals,
    investments: Vec<InvestmentDetails>,
}

impl MonthlySummary {
    pub fn month(&self) -> Month {
        self.month
    }

    pub fn service_totals(&self) -> &ServiceTotals {
        &self.service_totals
    }

    pub fn investments(&self) -> &[InvestmentDetails] {
        &self.investments
    }
}

#[derive(Debug, Clone)]
pub struct AnnualMonthSummary {
    month: Month,
    investments: Vec<InvestmentDetails>,
}

impl AnnualMonthSummary {
    pub fn month(&self) -> Month {
        self.month
    }

    pub fn investments(&self) -> &[InvestmentDetails] {
        &self.investments
    }
}

#[derive(Debug, Clone)]
pub struct AnnualSummary {
    year: ExerciseYear,
    service_totals: ServiceTotals,
    months: Vec<AnnualMonthSummary>,
}

impl AnnualSummary {
    pub fn year(&self) -> ExerciseYear {
        self.year
    }

    pub fn service_totals(&self) -> &ServiceTotals {
        &self.service_totals
    }

    pub fn months(&self) -> &[AnnualMonthSummary] {
        &self.months
    }
}

pub fn create_investment_details<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    input: CreateInvestmentInput,
) -> Result<InvestmentDetails, DomainError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let investment = investment_use_cases::prepare_create_investment(input)?;
    let derived = derive_details(connection, service_repository, &investment)?;
    let record = investment_repository.insert(connection, &investment)?;

    Ok(InvestmentDetails { record, derived })
}

pub fn update_investment_details<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    id: InvestmentId,
    input: UpdateInvestmentInput,
) -> Result<InvestmentDetails, DomainError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let current = investment_repository.get(connection, id)?;
    let investment = investment_use_cases::prepare_update_investment(current, input)?;
    let derived = derive_details(connection, service_repository, &investment)?;
    let record = investment_repository.update(connection, id, &investment)?;

    Ok(InvestmentDetails { record, derived })
}

pub fn list_investment_details_by_month<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    month: &str,
) -> Result<Vec<InvestmentDetails>, DomainError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let month = Month::parse(month)?;
    let records = investment_repository.list_by_month(connection, month)?;

    records
        .iter()
        .map(|record| details_from_record(connection, service_repository, record))
        .collect()
}

pub fn get_monthly_summary<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    month: &str,
) -> Result<MonthlySummary, DomainError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let month = Month::parse(month)?;
    let service_totals = get_service_totals(connection, service_repository)?;
    let records = investment_repository.list_by_month(connection, month)?;
    let investments = records
        .iter()
        .map(|record| details_from_record_with_totals(record, &service_totals))
        .collect::<Result<Vec<_>, _>>()?;

    Ok(MonthlySummary {
        month,
        service_totals,
        investments,
    })
}

pub fn get_annual_summary<S, I>(
    connection: &Connection,
    service_repository: &S,
    investment_repository: &I,
    year: &str,
) -> Result<AnnualSummary, DomainError>
where
    S: ServiceRepository + ?Sized,
    I: InvestmentRepository + ?Sized,
{
    let year = ExerciseYear::parse(year)?;
    let service_totals = get_service_totals(connection, service_repository)?;
    let records = investment_repository.list_by_year_range(
        connection,
        year.start_month(),
        year.end_month(),
    )?;
    let mut months = year
        .months()
        .into_iter()
        .map(|month| AnnualMonthSummary {
            month,
            investments: Vec::new(),
        })
        .collect::<Vec<_>>();

    for record in &records {
        let details = details_from_record_with_totals(record, &service_totals)?;
        let month_index = usize::from(record.investment().month().month() - 1);
        if let Some(month_summary) = months.get_mut(month_index) {
            month_summary.investments.push(details);
        }
    }

    Ok(AnnualSummary {
        year,
        service_totals,
        months,
    })
}
pub fn clear_annual_investments<I>(
    connection: &Connection,
    investment_repository: &I,
    year: &str,
) -> Result<u64, DomainError>
where
    I: InvestmentRepository + ?Sized,
{
    let year = ExerciseYear::parse(year)?;
    investment_repository.delete_by_year_range(connection, year.start_month(), year.end_month())
}

fn details_from_record<S>(
    connection: &Connection,
    service_repository: &S,
    record: &InvestmentRecord,
) -> Result<InvestmentDetails, DomainError>
where
    S: ServiceRepository + ?Sized,
{
    let service_totals = get_service_totals(connection, service_repository)?;
    details_from_record_with_totals(record, &service_totals)
}

fn details_from_record_with_totals(
    record: &InvestmentRecord,
    service_totals: &ServiceTotals,
) -> Result<InvestmentDetails, DomainError> {
    let derived = derive_details_with_totals(record.investment(), service_totals)?;

    Ok(InvestmentDetails {
        record: record.clone(),
        derived,
    })
}

fn derive_details<S>(
    connection: &Connection,
    service_repository: &S,
    investment: &Investment,
) -> Result<InvestmentDerived, DomainError>
where
    S: ServiceRepository + ?Sized,
{
    let service_totals = get_service_totals(connection, service_repository)?;
    derive_details_with_totals(investment, &service_totals)
}

fn derive_details_with_totals(
    investment: &Investment,
    service_totals: &ServiceTotals,
) -> Result<InvestmentDerived, DomainError> {
    let monthly_expenses = service_totals.user_share(investment.currency()).clone();

    let gross_yield = FinancialResults {
        definitive: DefinitiveCalculator.gross_yield(investment)?,
        provisional: ProvisionalCalculator.gross_yield(investment)?,
    };
    let net_yield = FinancialResults {
        definitive: DefinitiveCalculator.net_yield(investment)?,
        provisional: ProvisionalCalculator.net_yield(investment)?,
    };
    let coverage = FinancialResults {
        definitive: DefinitiveCalculator.coverage(
            investment.currency(),
            &net_yield.definitive,
            service_totals,
        )?,
        provisional: ProvisionalCalculator.coverage(
            investment.currency(),
            &net_yield.provisional,
            service_totals,
        )?,
    };

    Ok(InvestmentDerived {
        monthly_expenses,
        gross_yield,
        net_yield,
        coverage,
    })
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;
    use std::path::{Path, PathBuf};
    use std::time::{SystemTime, UNIX_EPOCH};

    use rusqlite::Connection;

    use super::*;
    use crate::application::service_repository::{ServiceId, ServiceRecord, ServiceRepository};
    use crate::domain::money::Currency;
    use crate::domain::service::{Service, ServiceStatus};
    use crate::infrastructure::database;
    use crate::infrastructure::investment_repository::SqliteInvestmentRepository;
    use crate::infrastructure::service_repository::SqliteServiceRepository;

    const INVESTMENT_REPOSITORY: SqliteInvestmentRepository = SqliteInvestmentRepository;
    const SERVICE_REPOSITORY: SqliteServiceRepository = SqliteServiceRepository;

    struct CountingServiceRepository {
        inner: SqliteServiceRepository,
        list_active_calls: Cell<usize>,
    }

    impl CountingServiceRepository {
        fn new() -> Self {
            Self {
                inner: SqliteServiceRepository,
                list_active_calls: Cell::new(0),
            }
        }

        fn calls(&self) -> usize {
            self.list_active_calls.get()
        }
    }

    impl ServiceRepository for CountingServiceRepository {
        fn insert(
            &self,
            connection: &Connection,
            service: &Service,
        ) -> Result<ServiceRecord, DomainError> {
            self.inner.insert(connection, service)
        }
        fn get(
            &self,
            connection: &Connection,
            id: ServiceId,
        ) -> Result<Option<ServiceRecord>, DomainError> {
            self.inner.get(connection, id)
        }
        fn update(
            &self,
            connection: &Connection,
            id: ServiceId,
            service: &Service,
        ) -> Result<ServiceRecord, DomainError> {
            self.inner.update(connection, id, service)
        }
        fn delete(&self, connection: &Connection, id: ServiceId) -> Result<(), DomainError> {
            self.inner.delete(connection, id)
        }
        fn set_status(
            &self,
            connection: &Connection,
            id: ServiceId,
            status: ServiceStatus,
        ) -> Result<ServiceRecord, DomainError> {
            self.inner.set_status(connection, id, status)
        }
        fn list_active(&self, connection: &Connection) -> Result<Vec<ServiceRecord>, DomainError> {
            self.list_active_calls.set(self.list_active_calls.get() + 1);
            self.inner.list_active(connection)
        }
        fn list_frozen(&self, connection: &Connection) -> Result<Vec<ServiceRecord>, DomainError> {
            self.inner.list_frozen(connection)
        }
    }

    fn temp_db_path(name: &str) -> PathBuf {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        std::env::temp_dir().join(format!("wallet_annual_{name}_{unique}.sqlite3"))
    }

    fn setup(name: &str) -> (PathBuf, Connection) {
        let path = temp_db_path(name);
        let connection = database::open(&path).unwrap();
        (path, connection)
    }

    fn cleanup(path: &Path) {
        let _ = std::fs::remove_file(path);
    }

    fn create_active_service(
        connection: &Connection,
        name: &str,
        amount: &str,
        currency: Currency,
        people: u32,
    ) {
        let service = Service::new_with_currency(name, amount, currency, people, None).unwrap();
        SERVICE_REPOSITORY.insert(connection, &service).unwrap();
    }

    fn insert_investment(
        connection: &Connection,
        month: &str,
        currency: Currency,
        capital: &str,
    ) -> InvestmentRecord {
        let investment =
            Investment::new_with_currency(month, capital, currency, "25", "30", "0").unwrap();
        INVESTMENT_REPOSITORY
            .insert(connection, &investment)
            .unwrap()
    }

    #[test]
    fn annual_summary_devuelve_12_meses_en_orden_y_vacios() {
        let (path, connection) = setup("twelve");
        let summary = get_annual_summary(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            "2026",
        )
        .unwrap();
        assert_eq!(summary.year().year(), 2026);
        assert_eq!(summary.months().len(), 12);
        let codes: Vec<String> = summary.months().iter().map(|m| m.month().code()).collect();
        assert_eq!(
            codes,
            vec![
                "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07",
                "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"
            ]
        );
        assert!(summary.months().iter().all(|m| m.investments().is_empty()));
        cleanup(&path);
    }

    #[test]
    fn annual_summary_agrupa_varias_cauciones_por_mes_sin_agregar() {
        let (path, connection) = setup("group");
        let first = insert_investment(&connection, "2026-03", Currency::Ars, "1000,00");
        let second = insert_investment(&connection, "2026-03", Currency::Ars, "2000,00");
        let other_month = insert_investment(&connection, "2026-05", Currency::Ars, "3000,00");

        let summary = get_annual_summary(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            "2026",
        )
        .unwrap();
        let march = summary
            .months()
            .iter()
            .find(|m| m.month().code() == "2026-03")
            .unwrap();
        let may = summary
            .months()
            .iter()
            .find(|m| m.month().code() == "2026-05")
            .unwrap();
        let april = summary
            .months()
            .iter()
            .find(|m| m.month().code() == "2026-04")
            .unwrap();

        assert_eq!(march.investments().len(), 2);
        assert_eq!(march.investments()[0].record.id(), first.id());
        assert_eq!(march.investments()[1].record.id(), second.id());
        assert_eq!(may.investments().len(), 1);
        assert_eq!(may.investments()[0].record.id(), other_month.id());
        assert!(april.investments().is_empty());
        cleanup(&path);
    }

    #[test]
    fn annual_summary_obtiene_totales_de_servicios_una_sola_vez() {
        let (path, connection) = setup("once");
        create_active_service(&connection, "Netflix", "1000,00", Currency::Ars, 2);
        insert_investment(&connection, "2026-01", Currency::Ars, "1000,00");
        insert_investment(&connection, "2026-06", Currency::Ars, "2000,00");
        insert_investment(&connection, "2026-12", Currency::Ars, "3000,00");
        let counting = CountingServiceRepository::new();

        let summary =
            get_annual_summary(&connection, &counting, &INVESTMENT_REPOSITORY, "2026").unwrap();

        assert_eq!(counting.calls(), 1);
        let expected =
            crate::domain::money::ExactMoney::from_parts(50000, 1, Currency::Ars).unwrap();
        assert_eq!(
            summary
                .service_totals()
                .user_share(Currency::Ars)
                .numerator_minor(),
            expected.numerator_minor()
        );
        assert_eq!(
            summary.months()[0].investments()[0]
                .derived
                .monthly_expenses
                .numerator_minor(),
            expected.numerator_minor()
        );
        cleanup(&path);
    }

    #[test]
    fn annual_summary_reutiliza_derivaciones_existentes_y_moneda_distinta() {
        let (path, connection) = setup("derived");
        create_active_service(&connection, "Spotify", "30,00", Currency::Usd, 1);
        let record = insert_investment(&connection, "2026-08", Currency::Usd, "100,00");

        let summary = get_annual_summary(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            "2026",
        )
        .unwrap();
        let august = summary
            .months()
            .iter()
            .find(|m| m.month().code() == "2026-08")
            .unwrap();
        let from_annual = &august.investments()[0];
        let expected =
            derive_details(&connection, &SERVICE_REPOSITORY, record.investment()).unwrap();

        assert_eq!(
            from_annual.derived.monthly_expenses.numerator_minor(),
            expected.monthly_expenses.numerator_minor()
        );
        assert_eq!(
            from_annual.derived.gross_yield.definitive.status(),
            expected.gross_yield.definitive.status()
        );
        assert_eq!(
            from_annual.derived.gross_yield.provisional.status(),
            expected.gross_yield.provisional.status()
        );
        assert_eq!(
            from_annual.derived.net_yield.definitive.status(),
            expected.net_yield.definitive.status()
        );
        assert_eq!(
            from_annual.derived.net_yield.provisional.status(),
            expected.net_yield.provisional.status()
        );
        assert_eq!(
            from_annual.derived.coverage.definitive.status(),
            expected.coverage.definitive.status()
        );
        assert_eq!(
            from_annual.derived.coverage.provisional.status(),
            expected.coverage.provisional.status()
        );
        assert_eq!(
            from_annual.derived.monthly_expenses.currency(),
            Currency::Usd
        );
        cleanup(&path);
    }

    #[test]
    fn annual_summary_ejercicio_vacio_y_ano_invalido() {
        let (path, connection) = setup("empty");
        let summary = get_annual_summary(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            "2026",
        )
        .unwrap();
        assert_eq!(summary.months().len(), 12);
        assert!(summary.months().iter().all(|m| m.investments().is_empty()));

        let error = get_annual_summary(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            "26",
        )
        .unwrap_err();
        match error {
            DomainError::Validation { field, .. } => assert_eq!(field, "year"),
            other => panic!("expected validation error, got {other:?}"),
        }
        cleanup(&path);
    }

    #[test]
    fn clear_annual_investments_elimina_solo_el_ejercicio_y_devuelve_cantidad() {
        let (path, connection) = setup("clear");
        insert_investment(&connection, "2025-12", Currency::Ars, "1000,00");
        insert_investment(&connection, "2026-01", Currency::Ars, "1000,00");
        insert_investment(&connection, "2026-12", Currency::Usd, "1000.00");
        insert_investment(&connection, "2027-01", Currency::Ars, "1000,00");

        let deleted =
            clear_annual_investments(&connection, &INVESTMENT_REPOSITORY, "2026").unwrap();
        assert_eq!(deleted, 2);

        let annual = get_annual_summary(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            "2026",
        )
        .unwrap();
        assert!(
            annual
                .months()
                .iter()
                .all(|month| month.investments().is_empty())
        );
        assert_eq!(
            get_monthly_summary(
                &connection,
                &SERVICE_REPOSITORY,
                &INVESTMENT_REPOSITORY,
                "2025-12"
            )
            .unwrap()
            .investments()
            .len(),
            1
        );
        assert_eq!(
            get_monthly_summary(
                &connection,
                &SERVICE_REPOSITORY,
                &INVESTMENT_REPOSITORY,
                "2027-01"
            )
            .unwrap()
            .investments()
            .len(),
            1
        );
        cleanup(&path);
    }

    #[test]
    fn clear_annual_investments_es_idempotente_en_ejercicio_vacio() {
        let (path, connection) = setup("clear-empty");
        insert_investment(&connection, "2025-12", Currency::Ars, "1000,00");

        let deleted =
            clear_annual_investments(&connection, &INVESTMENT_REPOSITORY, "2026").unwrap();
        let deleted_again =
            clear_annual_investments(&connection, &INVESTMENT_REPOSITORY, "2026").unwrap();

        assert_eq!(deleted, 0);
        assert_eq!(deleted_again, 0);
        assert_eq!(
            get_monthly_summary(
                &connection,
                &SERVICE_REPOSITORY,
                &INVESTMENT_REPOSITORY,
                "2025-12"
            )
            .unwrap()
            .investments()
            .len(),
            1
        );
        cleanup(&path);
    }

    #[test]
    fn clear_annual_investments_rechaza_ano_invalido() {
        let (path, connection) = setup("clear-invalid");
        let error =
            clear_annual_investments(&connection, &INVESTMENT_REPOSITORY, "26").unwrap_err();
        assert!(matches!(
            error,
            DomainError::Validation { field: "year", .. }
        ));
        cleanup(&path);
    }
    #[test]
    fn monthly_summary_sigue_funcionando_sin_regresion() {
        let (path, connection) = setup("monthly");
        create_active_service(&connection, "Luz", "900,00", Currency::Ars, 3);
        insert_investment(&connection, "2026-03", Currency::Ars, "1000,00");

        let summary = get_monthly_summary(
            &connection,
            &SERVICE_REPOSITORY,
            &INVESTMENT_REPOSITORY,
            "2026-03",
        )
        .unwrap();
        assert_eq!(summary.month().code(), "2026-03");
        assert_eq!(summary.investments().len(), 1);
        assert_eq!(
            summary.investments()[0]
                .derived
                .monthly_expenses
                .numerator_minor(),
            30000
        );
        cleanup(&path);
    }
}
