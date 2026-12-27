use chrono::{Datelike, NaiveDate};

use crate::domain::error::DomainError;
use crate::domain::money::{Currency, ExactMoney, Money};

const MAX_CATEGORY_CHARS: usize = 40;
const MAX_DESCRIPTION_CHARS: usize = 80;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MovementKind {
    Income,
    Expense,
}

impl MovementKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Income => "income",
            Self::Expense => "expense",
        }
    }

    pub fn parse(value: &str) -> Result<Self, DomainError> {
        match value {
            "income" => Ok(Self::Income),
            "expense" => Ok(Self::Expense),
            _ => Err(DomainError::validation("kind", "Elegí ingreso o gasto.")),
        }
    }
}

#[derive(Debug, Clone)]
pub struct MovementData {
    pub kind: MovementKind,
    pub amount: Money,
    pub date: NaiveDate,
    pub category: Option<String>,
    pub description: Option<String>,
    pub card_id: Option<String>,
}

pub struct MovementInput<'a> {
    pub kind: &'a str,
    pub amount: &'a str,
    pub currency_code: &'a str,
    pub date: &'a str,
    pub category: Option<&'a str>,
    pub description: Option<&'a str>,
    pub card_id: Option<&'a str>,
}

fn optional_text(
    value: Option<&str>,
    field: &'static str,
    max: usize,
) -> Result<Option<String>, DomainError> {
    let Some(text) = value.map(str::trim).filter(|text| !text.is_empty()) else {
        return Ok(None);
    };
    if text.chars().count() > max {
        return Err(DomainError::validation(
            field,
            format!("Usá hasta {max} caracteres."),
        ));
    }
    Ok(Some(text.to_owned()))
}

pub fn parse_date(value: &str) -> Result<NaiveDate, DomainError> {
    let invalid = || DomainError::validation("date", "Ingresá una fecha válida.");
    let date = NaiveDate::parse_from_str(value.trim(), "%Y-%m-%d").map_err(|_| invalid())?;
    if (2000..=2099).contains(&date.year()) {
        Ok(date)
    } else {
        Err(invalid())
    }
}

impl MovementData {
    pub fn parse(input: MovementInput<'_>) -> Result<Self, DomainError> {
        let kind = MovementKind::parse(input.kind)?;
        let currency = Currency::from_code(input.currency_code)
            .ok_or_else(|| DomainError::validation("currencyCode", "Elegí ARS o USD."))?;
        let amount = Money::from_major_decimal(input.amount.trim(), currency)?;
        if amount.minor_units() <= 0 {
            return Err(DomainError::validation(
                "amount",
                "El monto debe ser mayor que cero.",
            ));
        }
        Ok(Self {
            kind,
            amount,
            date: parse_date(input.date)?,
            category: optional_text(input.category, "category", MAX_CATEGORY_CHARS)?,
            description: optional_text(input.description, "description", MAX_DESCRIPTION_CHARS)?,
            card_id: input
                .card_id
                .map(str::trim)
                .filter(|id| !id.is_empty())
                .map(str::to_owned),
        })
    }
}

/// Ingresos y gastos de una moneda.
#[derive(Debug, Clone, Copy)]
pub struct Flow {
    pub income: Money,
    pub expense: Money,
}

impl Flow {
    pub const fn zero(currency: Currency) -> Self {
        Self {
            income: Money::zero(currency),
            expense: Money::zero(currency),
        }
    }

    pub fn add(&mut self, kind: MovementKind, amount: &Money) -> Result<(), DomainError> {
        let total = match kind {
            MovementKind::Income => &mut self.income,
            MovementKind::Expense => &mut self.expense,
        };
        *total = total.checked_add(amount)?;
        Ok(())
    }
}

/// Resultado del mes en pesos (D-052):
/// neto de cauciones + ingresos extra − mi parte de servicios − gastos extra.
pub fn month_result(
    investments_net: &ExactMoney,
    services_share: &ExactMoney,
    flow: &Flow,
) -> Result<ExactMoney, DomainError> {
    investments_net
        .checked_add(&ExactMoney::from_money(flow.income))?
        .checked_sub(services_share)?
        .checked_sub(&ExactMoney::from_money(flow.expense))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input<'a>() -> MovementInput<'a> {
        MovementInput {
            kind: "expense",
            amount: "3500,50",
            currency_code: "ARS",
            date: "2026-12-10",
            category: Some(" Salidas "),
            description: Some(""),
            card_id: Some(""),
        }
    }

    fn field_of(error: DomainError) -> &'static str {
        match error {
            DomainError::Validation { field, .. } => field,
            other => panic!("unexpected error: {other:?}"),
        }
    }

    #[test]
    fn normaliza_un_movimiento_valido() {
        let movement = MovementData::parse(input()).unwrap();
        assert_eq!(movement.amount.minor_units(), 350_050);
        assert_eq!(movement.category.as_deref(), Some("Salidas"));
        assert_eq!((movement.description, movement.card_id), (None, None));
    }

    #[test]
    fn rechaza_cada_dato_invalido_en_su_campo() {
        let long = "x".repeat(81);
        let cases = [
            (
                MovementInput {
                    kind: "otro",
                    ..input()
                },
                "kind",
            ),
            (
                MovementInput {
                    amount: "0",
                    ..input()
                },
                "amount",
            ),
            (
                MovementInput {
                    amount: "-5",
                    ..input()
                },
                "amount",
            ),
            (
                MovementInput {
                    amount: "abc",
                    ..input()
                },
                "amount",
            ),
            (
                MovementInput {
                    currency_code: "EUR",
                    ..input()
                },
                "currencyCode",
            ),
            (
                MovementInput {
                    date: "2026-02-30",
                    ..input()
                },
                "date",
            ),
            (
                MovementInput {
                    date: "1999-12-31",
                    ..input()
                },
                "date",
            ),
            (
                MovementInput {
                    description: Some(&long),
                    ..input()
                },
                "description",
            ),
        ];
        for (case, field) in cases {
            assert_eq!(field_of(MovementData::parse(case).unwrap_err()), field);
        }
    }

    #[test]
    fn calcula_el_resultado_del_mes_con_fracciones_exactas() {
        let mut flow = Flow::zero(Currency::Ars);
        flow.add(
            MovementKind::Income,
            &Money::from_minor_units(10_000, Currency::Ars),
        )
        .unwrap();
        flow.add(
            MovementKind::Expense,
            &Money::from_minor_units(2_500, Currency::Ars),
        )
        .unwrap();
        let net = ExactMoney::from_parts(100_000, 3, Currency::Ars).unwrap();
        let services = ExactMoney::from_parts(50_000, 3, Currency::Ars).unwrap();

        let result = month_result(&net, &services, &flow).unwrap();

        // 100000/3 + 10000 − 50000/3 − 2500 = 72500/3
        assert_eq!(
            (result.numerator_minor(), result.denominator()),
            (72_500, 3)
        );
    }
}
