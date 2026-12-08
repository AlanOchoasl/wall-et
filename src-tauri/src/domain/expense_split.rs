use std::cmp::Reverse;

use crate::domain::error::DomainError;
use crate::domain::money::{Currency, ExactMoney, Money};

/// Tope que mantiene inmediato el cálculo exacto de transferencias.
pub const MAX_PARTICIPANTS: usize = 20;
const CONCEPT_SEPARATOR: &str = " + ";

#[derive(Debug, Clone)]
pub struct Participant {
    name: String,
    concept: Option<String>,
    paid: Money,
}

impl Participant {
    /// Un importe vacío equivale a cero: la persona no pagó nada, pero participa.
    pub fn new(name: &str, amount: &str, concept: Option<&str>) -> Result<Self, DomainError> {
        let name = collapse_spaces(name);
        if name.is_empty() {
            return Err(DomainError::validation(
                "name",
                "Ingresá el nombre de la persona.",
            ));
        }

        let amount = amount.trim();
        let paid = if amount.is_empty() {
            Money::zero(Currency::Ars)
        } else {
            Money::from_major_decimal(amount, Currency::Ars)?
        };
        if paid.minor_units() < 0 {
            return Err(DomainError::validation(
                "amount",
                "El monto no puede ser negativo.",
            ));
        }

        Ok(Self {
            name,
            concept: concept
                .map(collapse_spaces)
                .filter(|concept| !concept.is_empty()),
            paid,
        })
    }

    pub fn name(&self) -> &str {
        &self.name
    }

    pub fn concept(&self) -> Option<&str> {
        self.concept.as_deref()
    }

    pub fn paid(&self) -> Money {
        self.paid
    }

    fn absorb(&mut self, other: Self) -> Result<(), DomainError> {
        self.paid = self.paid.checked_add(&other.paid)?;
        self.concept = match (self.concept.take(), other.concept) {
            (Some(current), Some(added)) => Some(join_concepts(&current, &added)),
            (current, added) => current.or(added),
        };
        Ok(())
    }
}

/// Pago entre participantes, identificados por su posición.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Transfer {
    pub from: usize,
    pub to: usize,
    pub minor_units: i64,
}

#[derive(Debug, Clone)]
pub struct ExpenseSplit {
    pub participants: Vec<Participant>,
    pub total: Money,
    /// Cuota exacta; los centavos sobrantes se reparten en `balances`.
    pub share: ExactMoney,
    /// Lo pagado menos lo que corresponde, en el orden de los participantes.
    pub balances: Vec<Money>,
    pub transfers: Vec<Transfer>,
}

/// Divide los pagos en partes iguales. Suma los de una misma persona y asigna
/// los centavos sobrantes a los primeros de la lista, para que todo cierre en cero.
pub fn split_expenses(payments: Vec<Participant>) -> Result<ExpenseSplit, DomainError> {
    let participants = merge_by_name(payments)?;
    if participants.is_empty() {
        return Err(DomainError::validation(
            "participants",
            "Agregá al menos una persona.",
        ));
    }
    if participants.len() > MAX_PARTICIPANTS {
        return Err(DomainError::validation(
            "participants",
            format!("Se admiten hasta {MAX_PARTICIPANTS} personas."),
        ));
    }

    let total = participants
        .iter()
        .try_fold(Money::zero(Currency::Ars), |total, participant| {
            total.checked_add(&participant.paid)
        })?;
    let people = participants.len() as i64;
    let base = total.minor_units() / people;
    let leftover = total.minor_units() % people;
    let balances: Vec<i64> = participants
        .iter()
        .zip(0_i64..)
        .map(|(participant, index)| {
            participant.paid.minor_units() - base - i64::from(index < leftover)
        })
        .collect();

    Ok(ExpenseSplit {
        share: total.checked_div_exact(people as u64)?,
        transfers: minimum_transfers(&balances),
        balances: balances
            .into_iter()
            .map(|balance| Money::from_minor_units(balance, Currency::Ars))
            .collect(),
        participants,
        total,
    })
}

fn merge_by_name(payments: Vec<Participant>) -> Result<Vec<Participant>, DomainError> {
    let mut merged: Vec<Participant> = Vec::new();
    for payment in payments {
        let key = payment.name.to_lowercase();
        match merged
            .iter_mut()
            .find(|participant| participant.name.to_lowercase() == key)
        {
            Some(participant) => participant.absorb(payment)?,
            None => merged.push(payment),
        }
    }
    Ok(merged)
}

/// Cada grupo de `k` personas cuyos saldos suman cero se salda con `k - 1`
/// transferencias, así que el mínimo se logra con la mayor cantidad de grupos.
fn minimum_transfers(balances: &[i64]) -> Vec<Transfer> {
    let pending: Vec<usize> = (0..balances.len())
        .filter(|&index| balances[index] != 0)
        .collect();
    let subsets = 1_usize << pending.len();
    let mut sums = vec![0_i64; subsets];
    let mut groups = vec![0_u8; subsets];

    for subset in 1..subsets {
        let lowest = subset.trailing_zeros() as usize;
        sums[subset] = sums[subset & (subset - 1)] + balances[pending[lowest]];
        groups[subset] =
            best_removal(subset, pending.len(), &groups).1 + u8::from(sums[subset] == 0);
    }

    let mut transfers = Vec::new();
    let mut group = Vec::new();
    let mut subset = subsets - 1;
    while subset != 0 {
        let (member, _) = best_removal(subset, pending.len(), &groups);
        group.push(pending[member]);
        subset ^= 1 << member;
        if sums[subset] == 0 {
            settle_group(&mut group, balances, &mut transfers);
        }
    }

    transfers.sort_by_key(|transfer| transfer.from);
    transfers
}

/// Integrante que conviene quitar del conjunto y los grupos que quedan sin él.
fn best_removal(subset: usize, members: usize, groups: &[u8]) -> (usize, u8) {
    (0..members)
        .filter(|member| subset & (1 << member) != 0)
        .map(|member| (member, groups[subset ^ (1 << member)]))
        .max_by_key(|&(_, count)| count)
        .unwrap_or_default()
}

/// El que más debe le paga al que más tiene a favor, hasta saldar el grupo.
fn settle_group(group: &mut Vec<usize>, balances: &[i64], transfers: &mut Vec<Transfer>) {
    group.sort_unstable();
    let (mut debtors, mut creditors): (Vec<_>, Vec<_>) = group
        .drain(..)
        .map(|index| (index, balances[index].abs()))
        .partition(|&(index, _)| balances[index] < 0);
    debtors.sort_by_key(|&(_, amount)| Reverse(amount));
    creditors.sort_by_key(|&(_, amount)| Reverse(amount));

    let mut creditors = creditors.into_iter();
    let mut creditor = creditors.next();
    for (from, mut debt) in debtors {
        while debt > 0 {
            let Some((to, credit)) = creditor.as_mut() else {
                return;
            };
            let minor_units = debt.min(*credit);
            transfers.push(Transfer {
                from,
                to: *to,
                minor_units,
            });
            debt -= minor_units;
            *credit -= minor_units;
            if *credit == 0 {
                creditor = creditors.next();
            }
        }
    }
}

fn collapse_spaces(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn join_concepts(current: &str, added: &str) -> String {
    let mut concepts: Vec<&str> = Vec::new();
    for concept in current
        .split(CONCEPT_SEPARATOR)
        .chain(added.split(CONCEPT_SEPARATOR))
    {
        let key = concept.to_lowercase();
        if !concepts.iter().any(|known| known.to_lowercase() == key) {
            concepts.push(concept);
        }
    }
    concepts.join(CONCEPT_SEPARATOR)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn split(payments: &[(&str, &str)]) -> ExpenseSplit {
        split_expenses(
            payments
                .iter()
                .map(|(name, amount)| Participant::new(name, amount, None).unwrap())
                .collect(),
        )
        .unwrap()
    }

    fn balances(split: &ExpenseSplit) -> Vec<i64> {
        split.balances.iter().map(Money::minor_units).collect()
    }

    fn assert_settles(balances: &[i64], transfers: &[Transfer]) {
        let mut pending = balances.to_vec();
        for transfer in transfers {
            assert!(transfer.minor_units > 0);
            pending[transfer.from] += transfer.minor_units;
            pending[transfer.to] -= transfer.minor_units;
        }
        assert!(pending.iter().all(|&balance| balance == 0), "{pending:?}");
    }

    #[test]
    fn reproduce_el_ejemplo_de_referencia() {
        let split = split(&[
            ("Lucas M.", "55000"),
            ("Camila R.", "35000"),
            ("Esteban T.", "15000"),
            ("Sofía V.", "15000"),
        ]);

        assert_eq!(split.total.minor_units(), 12_000_000);
        assert_eq!(split.share.rounded_minor(), 3_000_000);
        assert_eq!(
            balances(&split),
            [2_500_000, 500_000, -1_500_000, -1_500_000]
        );
        assert_eq!(
            split
                .transfers
                .iter()
                .map(|transfer| (transfer.from, transfer.to, transfer.minor_units))
                .collect::<Vec<_>>(),
            [(2, 0, 1_500_000), (3, 0, 1_000_000), (3, 1, 500_000)]
        );
    }

    #[test]
    fn centavos_sobrantes_van_a_los_primeros() {
        let split = split(&[("Ana", ""), ("Beto", "100"), ("Caro", "0")]);

        assert_eq!(balances(&split), [-3334, 6667, -3333]);
        assert_settles(&balances(&split), &split.transfers);
    }

    #[test]
    fn suma_pagos_de_la_misma_persona_y_junta_conceptos() {
        let payment = |name, amount, concept| Participant::new(name, amount, concept).unwrap();
        let split = split_expenses(vec![
            payment(" Sofía  V. ", "100,50", Some("Bebidas")),
            payment("Ana", "0", Some("  ")),
            payment("SOFÍA v.", "50", Some("Asado")),
            payment("sofía v.", "1", Some("bebidas")),
        ])
        .unwrap();

        assert_eq!(split.participants.len(), 2);
        assert_eq!(split.participants[0].name(), "Sofía V.");
        assert_eq!(split.participants[0].paid().minor_units(), 15_150);
        assert_eq!(split.participants[0].concept(), Some("Bebidas + Asado"));
        assert_eq!(split.participants[1].concept(), None);
    }

    #[test]
    fn encuentra_el_minimo_donde_el_metodo_habitual_no() {
        // Pagar siempre del mayor deudor al mayor acreedor usaría cuatro en el primero.
        for (balances, expected) in [
            (vec![500, 400, 300, -700, -500], 3),
            (vec![1000, 900, 700, -800, -800, -1000, -500, 500], 5),
            (vec![600, 500, 500, -700, -900], 4),
        ] {
            let transfers = minimum_transfers(&balances);
            assert_eq!(transfers.len(), expected);
            assert_settles(&balances, &transfers);
        }
    }

    #[test]
    fn sin_diferencias_no_hay_transferencias() {
        assert!(split(&[("Ana", "10"), ("Beto", "10")]).transfers.is_empty());
        assert!(split(&[("Ana", "0"), ("Beto", "0")]).transfers.is_empty());
        assert!(split(&[("Ana", "10")]).transfers.is_empty());
    }

    #[test]
    fn admite_veinte_personas_y_rechaza_mas() {
        let payments = |count: usize| {
            (0..count)
                .map(|index| {
                    Participant::new(
                        &format!("Persona {index}"),
                        &(index * index * 137).to_string(),
                        None,
                    )
                    .unwrap()
                })
                .collect()
        };

        let split = split_expenses(payments(MAX_PARTICIPANTS)).unwrap();
        assert_settles(&balances(&split), &split.transfers);
        assert!(split.transfers.len() < MAX_PARTICIPANTS);
        for count in [0, MAX_PARTICIPANTS + 1] {
            assert!(matches!(
                split_expenses(payments(count)),
                Err(DomainError::Validation {
                    field: "participants",
                    ..
                })
            ));
        }
    }

    #[test]
    fn rechaza_datos_invalidos() {
        for (name, amount, expected) in [
            (" ", "1", "name"),
            ("Ana", "-1", "amount"),
            ("Ana", "15.000", "amount"),
            ("Ana", "abc", "amount"),
        ] {
            assert!(matches!(
                Participant::new(name, amount, None),
                Err(DomainError::Validation { field, .. }) if field == expected
            ));
        }
    }

    #[test]
    fn informa_desbordamiento_del_total() {
        let huge = "92233720368547758,07";
        let payments = ["Ana", "Beto"]
            .map(|name| Participant::new(name, huge, None).unwrap())
            .to_vec();

        assert!(matches!(
            split_expenses(payments),
            Err(DomainError::ArithmeticOverflow { .. })
        ));
    }
}
