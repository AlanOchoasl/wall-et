use crate::application::error::AppError;
use crate::application::expense_split_dtos::{ExpenseSplitDto, PaymentInputDto};
use crate::domain::expense_split;

/// Calculadora sin persistencia: recibe todos los pagos y devuelve el reparto.
#[tauri::command]
pub fn split_expenses(payments: Vec<PaymentInputDto>) -> Result<ExpenseSplitDto, AppError> {
    let payments = payments
        .into_iter()
        .map(TryInto::try_into)
        .collect::<Result<_, _>>()?;

    Ok(ExpenseSplitDto::from(&expense_split::split_expenses(
        payments,
    )?))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn serializa_el_contrato_y_el_importe_se_puede_reenviar() {
        let payments: Vec<PaymentInputDto> = serde_json::from_value(json!([
            { "name": "Ana", "amount": "100,05", "concept": "Bebidas" },
            { "name": "Beto", "amount": "" }
        ]))
        .unwrap();
        let split = split_expenses(payments).unwrap();

        assert_eq!(
            serde_json::to_value(&split).unwrap(),
            json!({
                "participants": [
                    {
                        "name": "Ana",
                        "concept": "Bebidas",
                        "paid": { "minorUnits": "10005", "currencyCode": "ARS" },
                        "amount": "100,05",
                        "balance": {
                            "numeratorMinor": "5002", "denominator": "1",
                            "roundedMinor": "5002", "currencyCode": "ARS"
                        },
                        "position": "creditor"
                    },
                    {
                        "name": "Beto",
                        "concept": null,
                        "paid": { "minorUnits": "0", "currencyCode": "ARS" },
                        "amount": "0,00",
                        "balance": {
                            "numeratorMinor": "-5002", "denominator": "1",
                            "roundedMinor": "-5002", "currencyCode": "ARS"
                        },
                        "position": "debtor"
                    }
                ],
                "total": { "minorUnits": "10005", "currencyCode": "ARS" },
                "share": {
                    "numeratorMinor": "10005", "denominator": "2",
                    "roundedMinor": "5003", "currencyCode": "ARS"
                },
                "transfers": [{
                    "from": "Beto", "to": "Ana",
                    "amount": { "minorUnits": "5002", "currencyCode": "ARS" }
                }]
            })
        );

        let again = split
            .participants
            .iter()
            .map(|participant| PaymentInputDto {
                name: participant.name.clone(),
                amount: participant.amount.clone(),
                concept: participant.concept.clone(),
            })
            .collect();
        assert_eq!(split_expenses(again).unwrap(), split);
    }

    #[test]
    fn informa_el_campo_invalido() {
        let error = split_expenses(vec![PaymentInputDto {
            name: " ".into(),
            amount: "1".into(),
            concept: None,
        }])
        .unwrap_err();

        assert_eq!(error.field.as_deref(), Some("name"));
    }
}
