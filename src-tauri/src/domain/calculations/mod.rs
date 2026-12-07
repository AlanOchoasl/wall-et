//! Cálculo de una caución con la fórmula aprobada en D-042.
//!
//! Todos los importes son fracciones exactas; se redondean solo al mostrarse.

use std::cmp::Ordering;

use crate::domain::error::DomainError;
use crate::domain::fee_rates::FeeRates;
use crate::domain::investment::{Costs, Investment};
use crate::domain::money::{Currency, ExactMoney};
use crate::domain::service_totals::ServiceTotals;

const TNA_SCALE: u128 = 10_000;
const PPM: u128 = 1_000_000;
const YEAR_DAYS: u128 = 365;
const MARKET_FEE_DAYS: u128 = 90;

#[derive(Debug, Clone)]
pub struct CostBreakdown {
    pub commission: ExactMoney,
    pub commission_vat: ExactMoney,
    pub market_fee: ExactMoney,
    pub market_fee_vat: ExactMoney,
}

#[derive(Debug, Clone)]
pub struct InvestmentResult {
    pub gross_yield: ExactMoney,
    /// Ausente cuando el costo se cargó a mano.
    pub breakdown: Option<CostBreakdown>,
    pub costs: ExactMoney,
    pub net_yield: ExactMoney,
}

#[derive(Debug, Clone)]
pub enum Coverage {
    Covered,
    Deficit { amount: ExactMoney },
    IncompatibleCurrencies,
    ZeroExpenses,
}

pub fn calculate(investment: &Investment) -> Result<InvestmentResult, DomainError> {
    let capital = ExactMoney::from_money(investment.capital());
    let days = u128::from(investment.term_days());
    let gross_yield = scale(
        &capital,
        &[u128::from(investment.tna_basis_points()), days],
        TNA_SCALE * YEAR_DAYS,
    )?;

    let (breakdown, costs) = match investment.costs() {
        Costs::Manual { amount, .. } => (None, ExactMoney::from_money(amount)),
        Costs::Automatic(rates) => {
            let breakdown = cost_breakdown(&capital, &gross_yield, days, rates)?;
            let costs = breakdown
                .commission
                .checked_add(&breakdown.commission_vat)?
                .checked_add(&breakdown.market_fee)?
                .checked_add(&breakdown.market_fee_vat)?;
            (Some(breakdown), costs)
        }
    };
    let net_yield = gross_yield.checked_sub(&costs)?;

    Ok(InvestmentResult {
        gross_yield,
        breakdown,
        costs,
        net_yield,
    })
}

/// Capital más rendimiento neto.
pub fn total_received(
    investment: &Investment,
    net_yield: &ExactMoney,
) -> Result<ExactMoney, DomainError> {
    ExactMoney::from_money(investment.capital()).checked_add(net_yield)
}

/// TNA que equivale al rendimiento neto, en puntos básicos redondeados como los importes.
///
/// No existe cuando el capital o el plazo son cero.
pub fn net_tna_basis_points(
    investment: &Investment,
    net_yield: &ExactMoney,
) -> Result<Option<i128>, DomainError> {
    let capital = investment.capital().minor_units().unsigned_abs();
    let base = u128::from(capital) * u128::from(investment.term_days());
    if base == 0 {
        return Ok(None);
    }

    Ok(Some(
        scale(net_yield, &[TNA_SCALE, YEAR_DAYS], base)?.rounded_minor(),
    ))
}

pub fn coverage(
    investment_currency: Currency,
    net_yield: &ExactMoney,
    monthly_expenses: &ServiceTotals,
) -> Result<Coverage, DomainError> {
    let ars = monthly_expenses.ars().user_share();
    let usd = monthly_expenses.usd().user_share();
    let has_ars = ars.numerator_minor() != 0;
    let has_usd = usd.numerator_minor() != 0;

    if !has_ars && !has_usd {
        return Ok(Coverage::ZeroExpenses);
    }

    let has_other_currency = match investment_currency {
        Currency::Ars => has_usd,
        Currency::Usd => has_ars,
    };

    if has_other_currency {
        return Ok(Coverage::IncompatibleCurrencies);
    }

    if net_yield.currency() != investment_currency {
        return Err(DomainError::currency_mismatch(
            investment_currency.code(),
            net_yield.currency().code(),
        ));
    }

    let expenses = monthly_expenses.user_share(investment_currency);

    match net_yield.cmp_exact(expenses)? {
        Ordering::Less => Ok(Coverage::Deficit {
            amount: expenses.checked_sub(net_yield)?,
        }),
        Ordering::Equal | Ordering::Greater => Ok(Coverage::Covered),
    }
}

/// TNA promedio ponderada por capital, en puntos básicos con medio hacia arriba (D-044).
///
/// No existe cuando el capital total es cero.
pub fn weighted_tna_basis_points<'a>(
    investments: impl IntoIterator<Item = &'a Investment>,
) -> Result<Option<u64>, DomainError> {
    let overflow = || DomainError::arithmetic_overflow("tna", "TNA ponderada");
    let mut weighted = 0_u128;
    let mut capital = 0_u128;

    for investment in investments {
        let amount = u128::from(investment.capital().minor_units().unsigned_abs());
        weighted = amount
            .checked_mul(u128::from(investment.tna_basis_points()))
            .and_then(|value| weighted.checked_add(value))
            .ok_or_else(overflow)?;
        capital = capital.checked_add(amount).ok_or_else(overflow)?;
    }

    if capital == 0 {
        return Ok(None);
    }
    u64::try_from((weighted + capital / 2) / capital)
        .map(Some)
        .map_err(|_| overflow())
}

fn cost_breakdown(
    capital: &ExactMoney,
    gross_yield: &ExactMoney,
    days: u128,
    rates: FeeRates,
) -> Result<CostBreakdown, DomainError> {
    let vat = u128::from(rates.vat_ppm());
    let commission = scale(
        capital,
        &[u128::from(rates.commission_ppm()), days],
        PPM * YEAR_DAYS,
    )?;
    let market_fee = scale(
        &capital.checked_add(gross_yield)?,
        &[u128::from(rates.market_fee_ppm()), days],
        PPM * MARKET_FEE_DAYS,
    )?;

    Ok(CostBreakdown {
        commission_vat: scale(&commission, &[vat], PPM)?,
        market_fee_vat: scale(&market_fee, &[vat], PPM)?,
        commission,
        market_fee,
    })
}

/// Multiplica por cada factor y divide, sin perder precisión.
fn scale(amount: &ExactMoney, factors: &[u128], divisor: u128) -> Result<ExactMoney, DomainError> {
    let overflow = || DomainError::arithmetic_overflow("yield", "cálculo de la caución");
    let numerator = factors
        .iter()
        .try_fold(amount.numerator_minor(), |product, factor| {
            product.checked_mul(i128::try_from(*factor).ok()?)
        })
        .ok_or_else(overflow)?;
    let denominator = amount
        .denominator()
        .checked_mul(divisor)
        .ok_or_else(overflow)?;

    ExactMoney::from_parts(numerator, denominator, amount.currency())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::money::Money;
    use crate::domain::service::Service;
    use crate::domain::service_totals::calculate_service_totals;

    fn manual(capital: &str, currency: Currency, tna: &str, days: &str, costs: &str) -> Investment {
        Investment::new_with_currency("2026-01", capital, currency, tna, days, costs).unwrap()
    }

    fn automatic(capital: &str, currency: Currency, tna: &str, days: &str) -> Investment {
        let rates = FeeRates::default_for(currency);
        Investment::parse("2026-01", capital, currency, tna, days, None, Some(rates)).unwrap()
    }

    fn money(minor_units: i64, currency: Currency) -> ExactMoney {
        ExactMoney::from_money(Money::from_minor_units(minor_units, currency))
    }

    fn totals(ars: &str, usd: &str) -> ServiceTotals {
        let services = [(ars, Currency::Ars), (usd, Currency::Usd)]
            .into_iter()
            .filter(|(amount, _)| *amount != "0")
            .map(|(amount, currency)| {
                Service::new_with_currency("Servicio", amount, currency, 1, None).unwrap()
            })
            .collect::<Vec<_>>();
        calculate_service_totals(&services).unwrap()
    }

    fn assert_exact(value: &ExactMoney, numerator: i128, denominator: u128, currency: Currency) {
        assert_eq!(value.numerator_minor(), numerator);
        assert_eq!(value.denominator(), denominator);
        assert_eq!(value.currency(), currency);
    }

    #[test]
    fn reproduce_la_operacion_de_referencia_de_iol() {
        let investment = automatic("2500000,00", Currency::Ars, "24,5", "34");
        let result = calculate(&investment).unwrap();
        let breakdown = result.breakdown.as_ref().unwrap();

        assert_eq!(result.gross_yield.rounded_minor(), 5_705_479);
        assert_eq!(breakdown.commission.rounded_minor(), 419_178);
        // IOL muestra 880,28 porque calcula el IVA sobre la comisión ya redondeada.
        assert_eq!(breakdown.commission_vat.rounded_minor(), 88_027);
        assert_eq!(breakdown.market_fee.rounded_minor(), 43_470);
        assert_eq!(breakdown.market_fee_vat.rounded_minor(), 9_129);
        assert_eq!(result.costs.rounded_minor(), 559_804);
        assert_eq!(result.net_yield.rounded_minor(), 5_145_675);
        assert_eq!(
            total_received(&investment, &result.net_yield)
                .unwrap()
                .rounded_minor(),
            255_145_675
        );
        assert_eq!(
            net_tna_basis_points(&investment, &result.net_yield).unwrap(),
            Some(2_210)
        );
    }

    #[test]
    fn tna_ponderada_pesa_por_capital_y_redondea_medio_hacia_arriba() {
        let average = |items: &[(&str, &str)]| {
            let investments = items
                .iter()
                .map(|(capital, tna)| manual(capital, Currency::Ars, tna, "30", "0"))
                .collect::<Vec<_>>();
            weighted_tna_basis_points(&investments).unwrap()
        };

        assert_eq!(average(&[("3000", "40"), ("1000", "20")]), Some(3_500));
        assert_eq!(
            average(&[("1000", "10,00"), ("1000", "10,01")]),
            Some(1_001)
        );
        assert_eq!(average(&[("0", "40")]), None);
        assert_eq!(average(&[]), None);
    }

    #[test]
    fn usd_usa_su_propia_comision() {
        let result = calculate(&automatic("1000", Currency::Usd, "1", "365")).unwrap();

        assert_exact(&result.breakdown.unwrap().commission, 400, 1, Currency::Usd);
    }

    #[test]
    fn importes_grandes_se_calculan_sin_desbordar() {
        assert!(calculate(&automatic("10000000000000", Currency::Ars, "99,99", "120")).is_ok());
    }

    #[test]
    fn costo_manual_reemplaza_al_calculado_y_admite_neto_negativo() {
        let positive = calculate(&manual("1000", Currency::Ars, "10", "365", "25,50")).unwrap();
        let negative = calculate(&manual("1000", Currency::Usd, "10", "365", "200")).unwrap();

        assert!(positive.breakdown.is_none());
        assert_exact(&positive.costs, 2_550, 1, Currency::Ars);
        assert_exact(&positive.net_yield, 7_450, 1, Currency::Ars);
        assert_exact(&negative.net_yield, -10_000, 1, Currency::Usd);
    }

    #[test]
    fn interes_conserva_la_fraccion_exacta() {
        let result = calculate(&manual("100", Currency::Ars, "5", "30", "0")).unwrap();

        assert_exact(&result.gross_yield, 3_000, 73, Currency::Ars);
    }

    #[test]
    fn ceros_no_tienen_tna_neta() {
        for (capital, days) in [("0", "30"), ("1000", "0")] {
            let investment = automatic(capital, Currency::Ars, "10", days);
            let result = calculate(&investment).unwrap();

            assert_exact(&result.net_yield, 0, 1, Currency::Ars);
            assert_eq!(
                net_tna_basis_points(&investment, &result.net_yield).unwrap(),
                None
            );
        }
    }

    #[test]
    fn detecta_desbordamiento() {
        let investment = manual(
            "92233720368547758.07",
            Currency::Ars,
            "184467440737095516",
            "4294967295",
            "0",
        );

        assert!(matches!(
            calculate(&investment).unwrap_err(),
            DomainError::ArithmeticOverflow { .. }
        ));
    }

    #[test]
    fn cobertura_compara_en_la_misma_moneda() {
        for (currency, expenses) in [
            (Currency::Ars, totals("5500", "0")),
            (Currency::Usd, totals("0", "5500")),
        ] {
            let covered = |net| coverage(currency, &money(net, currency), &expenses).unwrap();

            assert!(matches!(covered(800_000), Coverage::Covered));
            assert!(matches!(covered(550_000), Coverage::Covered));
            match covered(400_000) {
                Coverage::Deficit { amount } => assert_exact(&amount, 150_000, 1, currency),
                other => panic!("cobertura inesperada: {other:?}"),
            }
        }
    }

    #[test]
    fn deficit_conserva_fraccion_exacta() {
        let shared = Service::new("Fraccion", "100,00", 3, None).unwrap();
        let expenses = calculate_service_totals(std::slice::from_ref(&shared)).unwrap();

        match coverage(Currency::Ars, &money(0, Currency::Ars), &expenses).unwrap() {
            Coverage::Deficit { amount } => assert_exact(&amount, 10_000, 3, Currency::Ars),
            other => panic!("cobertura inesperada: {other:?}"),
        }
    }

    #[test]
    fn cobertura_distingue_gastos_en_cero_y_monedas_incompatibles() {
        let verdict =
            |ars, usd| coverage(Currency::Ars, &money(1, Currency::Ars), &totals(ars, usd));

        assert!(matches!(verdict("0", "0"), Ok(Coverage::ZeroExpenses)));
        for ars in ["0", "5500"] {
            assert!(matches!(
                verdict(ars, "5500"),
                Ok(Coverage::IncompatibleCurrencies)
            ));
        }
    }

    #[test]
    fn cobertura_rechaza_neto_en_otra_moneda() {
        let error = coverage(
            Currency::Ars,
            &money(800_000, Currency::Usd),
            &totals("5500", "0"),
        )
        .unwrap_err();

        assert!(matches!(
            error,
            DomainError::CurrencyMismatch {
                expected: "ARS",
                found: "USD",
            }
        ));
    }

    #[test]
    fn modulos_no_usan_punto_flotante_binario() {
        for source in [include_str!("mod.rs"), include_str!("../fee_rates.rs")] {
            for width in ["32", "64"] {
                assert!(!source.contains(&format!("f{width}")));
            }
        }
    }
}
