//! Modelo del documento PDF anual de Cauciones (D-038).
//!
//! Define qué contiene el documento; no conoce fuentes, páginas ni medidas.

use crate::application::investment_queries::{AnnualSummary, FinancialResults, InvestmentDetails};
use crate::domain::calculations::Coverage;
use crate::domain::money::{ExactMoney, Money};

pub const COLUMN_HEADERS: [&str; 7] = [
    "capital invertido",
    "TNA",
    "plazo",
    "rendimiento bruto",
    "gastos mensuales",
    "rendimiento neto",
    "cobertura de gastos",
];

pub const EMPTY_MONTH_TEXT: &str = "Sin cauciones";

/// Párrafos de una celda; cada uno comienza en una línea nueva.
pub type Cell = Vec<String>;
pub type Row = [Cell; 7];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MonthBlock {
    pub label: &'static str,
    pub rows: Vec<Row>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AnnualDocument {
    pub title: &'static str,
    pub exercise: String,
    pub months: Vec<MonthBlock>,
}

impl From<&AnnualSummary> for AnnualDocument {
    fn from(summary: &AnnualSummary) -> Self {
        Self {
            title: "Wall-et",
            exercise: format!("Ejercicio {:04}", summary.year().year()),
            months: summary
                .months()
                .iter()
                .map(|month| MonthBlock {
                    label: month_label(month.month().month()),
                    rows: month.investments().iter().map(investment_row).collect(),
                })
                .collect(),
        }
    }
}

fn investment_row(details: &InvestmentDetails) -> Row {
    let investment = details.record.investment();
    let derived = &details.derived;
    let tna = investment.tna_basis_points();

    [
        vec![format_money(investment.capital())],
        vec![format!("{},{:02} %", tna / 100, tna % 100)],
        vec![format!("{} días", investment.term_days())],
        format_routes(&derived.gross_yield, format_exact),
        vec![format_exact(&derived.monthly_expenses)],
        format_routes(&derived.net_yield, format_exact),
        format_routes(&derived.coverage, format_coverage),
    ]
}

fn format_routes<T>(results: &FinancialResults<T>, format_value: fn(&T) -> String) -> Cell {
    let text = |value: Option<&T>| value.map_or_else(|| "no disponible".to_owned(), format_value);

    vec![
        format!("Definitivo: {}", text(results.definitive.value())),
        format!("Provisional: {}", text(results.provisional.value())),
    ]
}

fn format_coverage(coverage: &Coverage) -> String {
    match coverage {
        Coverage::Covered => "Cubierto".to_owned(),
        Coverage::Deficit { amount } => format!("Déficit de {}", format_exact(amount)),
        Coverage::IncompatibleCurrencies => "Monedas incompatibles".to_owned(),
        Coverage::ZeroExpenses => "Gastos en cero".to_owned(),
    }
}

fn format_money(money: Money) -> String {
    format_minor(money.currency().code(), i128::from(money.minor_units()))
}

/// Conserva la división cuando el importe no es exacto en centavos (D-028).
fn format_exact(money: &ExactMoney) -> String {
    let amount = format_minor(money.currency().code(), money.numerator_minor());

    if money.denominator() == 1 {
        amount
    } else {
        format!("{amount} ÷ {}", money.denominator())
    }
}

fn format_minor(currency: &str, minor_units: i128) -> String {
    let sign = if minor_units < 0 { "-" } else { "" };
    let absolute = minor_units.unsigned_abs();

    format!("{currency} {sign}{},{:02}", absolute / 100, absolute % 100)
}

fn month_label(month: u8) -> &'static str {
    match month {
        1 => "Enero",
        2 => "Febrero",
        3 => "Marzo",
        4 => "Abril",
        5 => "Mayo",
        6 => "Junio",
        7 => "Julio",
        8 => "Agosto",
        9 => "Septiembre",
        10 => "Octubre",
        11 => "Noviembre",
        12 => "Diciembre",
        _ => unreachable!("Month garantiza valores entre 1 y 12"),
    }
}

#[cfg(test)]
mod tests {
    use rusqlite::Connection;

    use super::*;
    use crate::application::investment_queries::get_annual_summary;
    use crate::application::investment_repository::InvestmentRepository;
    use crate::application::service_repository::ServiceRepository;
    use crate::domain::investment::Investment;
    use crate::domain::money::Currency;
    use crate::domain::service::Service;
    use crate::infrastructure::database;
    use crate::infrastructure::investment_repository::SqliteInvestmentRepository;
    use crate::infrastructure::service_repository::SqliteServiceRepository;

    fn add_investment(connection: &Connection, month: &str, capital: &str, taxes: &str) {
        let investment =
            Investment::new_with_currency(month, capital, Currency::Ars, "30", "365", taxes)
                .unwrap();
        SqliteInvestmentRepository
            .insert(connection, &investment)
            .unwrap();
    }

    fn add_service(connection: &Connection, amount: &str, currency: Currency, people: u32) {
        let service =
            Service::new_with_currency("Servicio", amount, currency, people, None).unwrap();
        SqliteServiceRepository
            .insert(connection, &service)
            .unwrap();
    }

    fn document(connection: &Connection) -> AnnualDocument {
        let summary = get_annual_summary(
            connection,
            &SqliteServiceRepository,
            &SqliteInvestmentRepository,
            "2026",
        )
        .unwrap();
        AnnualDocument::from(&summary)
    }

    #[test]
    fn ejercicio_vacio_conserva_encabezado_y_doce_meses_en_orden() {
        let connection = database::open_in_memory().unwrap();
        let document = document(&connection);

        assert_eq!(document.title, "Wall-et");
        assert_eq!(document.exercise, "Ejercicio 2026");
        assert_eq!(
            document
                .months
                .iter()
                .map(|month| month.label)
                .collect::<Vec<_>>(),
            [
                "Enero",
                "Febrero",
                "Marzo",
                "Abril",
                "Mayo",
                "Junio",
                "Julio",
                "Agosto",
                "Septiembre",
                "Octubre",
                "Noviembre",
                "Diciembre"
            ]
        );
        assert!(document.months.iter().all(|month| month.rows.is_empty()));
    }

    #[test]
    fn caucion_muestra_las_siete_columnas_completas() {
        let connection = database::open_in_memory().unwrap();
        add_service(&connection, "100,00", Currency::Ars, 3);
        add_investment(&connection, "2026-01", "1000,00", "50,00");

        let document = document(&connection);

        assert_eq!(
            document.months[0].rows,
            [[
                vec!["ARS 1000,00".to_owned()],
                vec!["30,00 %".to_owned()],
                vec!["365 días".to_owned()],
                vec![
                    "Definitivo: no disponible".to_owned(),
                    "Provisional: ARS 300,00".to_owned()
                ],
                vec!["ARS 100,00 ÷ 3".to_owned()],
                vec![
                    "Definitivo: no disponible".to_owned(),
                    "Provisional: ARS 250,00".to_owned()
                ],
                vec![
                    "Definitivo: no disponible".to_owned(),
                    "Provisional: Cubierto".to_owned()
                ],
            ]]
        );
    }

    #[test]
    fn cobertura_distingue_deficit_gastos_en_cero_y_monedas_incompatibles() {
        let coverage = |services: &[(&str, Currency)]| {
            let connection = database::open_in_memory().unwrap();
            for (amount, currency) in services {
                add_service(&connection, amount, *currency, 1);
            }
            add_investment(&connection, "2026-01", "1000,00", "350,00");
            document(&connection).months[0].rows[0][6][1].clone()
        };

        assert_eq!(coverage(&[]), "Provisional: Gastos en cero");
        assert_eq!(
            coverage(&[("100,00", Currency::Ars)]),
            "Provisional: Déficit de ARS 150,00"
        );
        assert_eq!(
            coverage(&[("100,00", Currency::Usd)]),
            "Provisional: Monedas incompatibles"
        );
    }

    #[test]
    fn varias_cauciones_se_listan_individualmente_y_sin_totales() {
        let connection = database::open_in_memory().unwrap();
        add_investment(&connection, "2026-03", "1000,00", "0");
        add_investment(&connection, "2026-03", "2000,00", "0");

        let document = document(&connection);
        let mut capitals: Vec<_> = document.months[2]
            .rows
            .iter()
            .map(|row| row[0][0].as_str())
            .collect();
        capitals.sort_unstable();

        assert_eq!(capitals, ["ARS 1000,00", "ARS 2000,00"]);
        assert_eq!(
            document
                .months
                .iter()
                .filter(|month| month.rows.is_empty())
                .count(),
            11
        );
    }

    #[test]
    fn doce_meses_con_datos_ubican_cada_caucion_en_su_mes() {
        let connection = database::open_in_memory().unwrap();
        for month in 1..=12 {
            add_investment(
                &connection,
                &format!("2026-{month:02}"),
                &format!("{month}000,00"),
                "0",
            );
        }

        for (index, month) in document(&connection).months.iter().enumerate() {
            assert_eq!(month.rows.len(), 1);
            assert_eq!(month.rows[0][0], [format!("ARS {}000,00", index + 1)]);
        }
    }

    #[test]
    fn importes_negativos_menores_a_una_unidad_conservan_el_signo() {
        assert_eq!(format_minor("ARS", -5), "ARS -0,05");
        assert_eq!(format_minor("USD", -12_345), "USD -123,45");
    }
}
