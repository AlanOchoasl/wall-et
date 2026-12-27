use chrono::{Datelike, Days, Months, NaiveDate};

use crate::domain::error::DomainError;
use crate::domain::money::{Currency, ExactMoney};
use crate::domain::service::{Service, ServiceStatus};
use crate::domain::service_totals::calculate_service_totals;

/// Proporción de mi gasto que representa cada servicio, en décimas de punto
/// porcentual redondeadas solo para mostrar. Compara servicios de una misma
/// moneda y omite los que no tienen costo.
pub fn distribution(
    services: &[Service],
    currency: Currency,
) -> Result<Vec<(usize, u32)>, DomainError> {
    let totals = calculate_service_totals(services)?;
    let total = totals.user_share(currency);

    services
        .iter()
        .enumerate()
        .filter(|(_, service)| {
            service.status() == ServiceStatus::Active
                && service.currency() == currency
                && service.total_cost().minor_units() > 0
        })
        .map(|(index, service)| Ok((index, per_mille(&service.my_share()?, total)?)))
        .collect()
}

fn per_mille(part: &ExactMoney, total: &ExactMoney) -> Result<u32, DomainError> {
    let overflow = || DomainError::arithmetic_overflow("amount", "distribución del gasto");
    let numerator = part
        .numerator_minor()
        .unsigned_abs()
        .checked_mul(total.denominator())
        .and_then(|value| value.checked_mul(1000))
        .ok_or_else(overflow)?;
    let denominator = total
        .numerator_minor()
        .unsigned_abs()
        .checked_mul(part.denominator())
        .ok_or_else(overflow)?;
    let rounded = numerator
        .checked_add(denominator / 2)
        .and_then(|value| value.checked_div(denominator))
        .ok_or_else(overflow)?;

    u32::try_from(rounded).map_err(|_| overflow())
}

/// Fecha del próximo cobro y posiciones de los servicios que se cobran ese día.
/// El día de hoy cuenta como próximo.
pub fn next_billing(services: &[Service], today: NaiveDate) -> Option<(NaiveDate, Vec<usize>)> {
    let dates: Vec<(usize, NaiveDate)> = services
        .iter()
        .enumerate()
        .filter(|(_, service)| service.status() == ServiceStatus::Active)
        .filter_map(|(index, service)| {
            let day = service.details().billing_day()?;
            Some((index, next_date(day, today)?))
        })
        .collect();
    let next = dates.iter().map(|(_, date)| *date).min()?;

    Some((
        next,
        dates
            .into_iter()
            .filter(|(_, date)| *date == next)
            .map(|(index, _)| index)
            .collect(),
    ))
}

fn next_date(day: u32, today: NaiveDate) -> Option<NaiveDate> {
    let this_month = date_in_month(day, today)?;
    if this_month >= today {
        Some(this_month)
    } else {
        date_in_month(day, today.with_day(1)?.checked_add_months(Months::new(1))?)
    }
}

/// Si el mes no tiene ese día, usa el último.
fn date_in_month(day: u32, month: NaiveDate) -> Option<NaiveDate> {
    month.with_day(day).or_else(|| {
        month
            .with_day(1)?
            .checked_add_months(Months::new(1))?
            .checked_sub_days(Days::new(1))
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::service::ServiceDetails;

    fn service(cost: &str, currency: Currency, people: u32, day: Option<u32>) -> Service {
        Service::new_with_currency("Servicio", cost, currency, people, None)
            .unwrap()
            .with_details(ServiceDetails::new(None, day, None).unwrap())
    }

    fn date(text: &str) -> NaiveDate {
        text.parse().unwrap()
    }

    #[test]
    fn distribuye_segun_mi_parte_y_separa_monedas() {
        let services = [
            service("10000,00", Currency::Ars, 4, None),
            service("20,00", Currency::Usd, 1, None),
            service("5000,00", Currency::Ars, 1, None),
            service("0", Currency::Ars, 1, None),
            service("9000,00", Currency::Ars, 1, None).freeze(),
        ];

        assert_eq!(
            distribution(&services, Currency::Ars).unwrap(),
            [(0, 333), (2, 667)]
        );
        assert_eq!(distribution(&services, Currency::Usd).unwrap(), [(1, 1000)]);
        assert!(distribution(&[], Currency::Ars).unwrap().is_empty());
    }

    #[test]
    fn proximo_cobro_incluye_hoy_y_agrupa_el_mismo_dia() {
        let services = [
            service("1", Currency::Ars, 1, Some(5)),
            service("1", Currency::Ars, 1, Some(20)),
            service("1", Currency::Ars, 1, None),
            service("1", Currency::Usd, 1, Some(20)),
            service("1", Currency::Ars, 1, Some(9)).freeze(),
        ];

        for (today, expected, indexes) in [
            ("2026-12-08", "2026-12-20", vec![1, 3]),
            ("2026-12-20", "2026-12-20", vec![1, 3]),
            ("2026-12-21", "2027-01-05", vec![0]),
        ] {
            assert_eq!(
                next_billing(&services, date(today)),
                Some((date(expected), indexes))
            );
        }
    }

    #[test]
    fn dia_inexistente_usa_el_ultimo_del_mes() {
        let services = [service("1", Currency::Ars, 1, Some(31))];

        for (today, expected) in [
            ("2027-02-10", "2027-02-28"),
            ("2028-02-29", "2028-02-29"),
            ("2026-04-30", "2026-04-30"),
            ("2026-12-31", "2026-12-31"),
        ] {
            assert_eq!(
                next_billing(&services, date(today)).unwrap().0,
                date(expected)
            );
        }
    }

    #[test]
    fn sin_dias_de_cobro_no_hay_proximo() {
        let services = [service("1", Currency::Ars, 1, None)];

        assert_eq!(next_billing(&services, date("2026-12-08")), None);
    }
}
