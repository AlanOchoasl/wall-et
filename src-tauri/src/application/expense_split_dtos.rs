use serde::{Deserialize, Serialize};

use crate::application::service_dtos::{ExactMoneyDto, MoneyDto};
use crate::domain::error::DomainError;
use crate::domain::expense_split::{ExpenseSplit, Participant};
use crate::domain::money::{Currency, ExactMoney, Money};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PaymentInputDto {
    pub name: String,
    pub amount: String,
    #[serde(default)]
    pub concept: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParticipantDto {
    pub name: String,
    pub concept: Option<String>,
    pub paid: MoneyDto,
    /// Importe pagado tal como se escribe en el formulario.
    pub amount: String,
    pub balance: ExactMoneyDto,
    pub position: PositionDto,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PositionDto {
    Creditor,
    Debtor,
    Settled,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferDto {
    pub from: String,
    pub to: String,
    pub amount: MoneyDto,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpenseSplitDto {
    pub participants: Vec<ParticipantDto>,
    pub total: MoneyDto,
    pub share: ExactMoneyDto,
    pub transfers: Vec<TransferDto>,
}

impl TryFrom<PaymentInputDto> for Participant {
    type Error = DomainError;

    fn try_from(value: PaymentInputDto) -> Result<Self, Self::Error> {
        Self::new(&value.name, &value.amount, value.concept.as_deref())
    }
}

impl From<&ExpenseSplit> for ExpenseSplitDto {
    fn from(split: &ExpenseSplit) -> Self {
        let name = |index: usize| split.participants[index].name().to_owned();

        Self {
            participants: split
                .participants
                .iter()
                .zip(&split.balances)
                .map(|(participant, balance)| {
                    let paid = participant.paid();
                    ParticipantDto {
                        name: participant.name().to_owned(),
                        concept: participant.concept().map(str::to_owned),
                        amount: format!(
                            "{},{:02}",
                            paid.minor_units() / 100,
                            paid.minor_units() % 100
                        ),
                        paid: MoneyDto::from(paid),
                        balance: ExactMoneyDto::from(&ExactMoney::from_money(*balance)),
                        position: match balance.minor_units() {
                            0 => PositionDto::Settled,
                            1.. => PositionDto::Creditor,
                            _ => PositionDto::Debtor,
                        },
                    }
                })
                .collect(),
            total: MoneyDto::from(split.total),
            share: ExactMoneyDto::from(&split.share),
            transfers: split
                .transfers
                .iter()
                .map(|transfer| TransferDto {
                    from: name(transfer.from),
                    to: name(transfer.to),
                    amount: MoneyDto::from(Money::from_minor_units(
                        transfer.minor_units,
                        Currency::Ars,
                    )),
                })
                .collect(),
        }
    }
}
