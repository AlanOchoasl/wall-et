//! Números que envía InvertirOnline (D-055).
//!
//! IOL manda importes y tasas como números JSON. Se leen como texto exacto
//! ("1234.5678") y se convierten con fracciones exactas, sin punto flotante.

use crate::domain::error::DomainError;
use crate::domain::money::{Currency, ExactMoney};

const MAX_SCALE: u32 = 12;

fn invalid() -> DomainError {
    DomainError::Internal("InvertirOnline envió un número con un formato inesperado.".to_owned())
}

/// "-12.50" → (-1250, 2).
fn parse(text: &str) -> Result<(i128, u32), DomainError> {
    let (negative, body) = match text.strip_prefix('-') {
        Some(rest) => (true, rest),
        None => (false, text),
    };
    let (integer, fraction) = body.split_once('.').unwrap_or((body, ""));
    let digits_only = |part: &str| part.bytes().all(|byte| byte.is_ascii_digit());
    if integer.is_empty()
        || !digits_only(integer)
        || !digits_only(fraction)
        || (body.contains('.') && fraction.is_empty())
    {
        return Err(invalid());
    }
    let fraction = fraction.trim_end_matches('0');
    let scale = u32::try_from(fraction.len()).map_err(|_| invalid())?;
    if scale > MAX_SCALE {
        return Err(invalid());
    }
    let magnitude: i128 = format!("{integer}{fraction}")
        .parse()
        .map_err(|_| invalid())?;
    Ok((if negative { -magnitude } else { magnitude }, scale))
}

/// Importe exacto en la moneda indicada.
pub fn parse_amount(text: &str, currency: Currency) -> Result<ExactMoney, DomainError> {
    let (digits, scale) = parse(text)?;
    let numerator = digits
        .checked_mul(100)
        .ok_or_else(|| DomainError::arithmetic_overflow("iol", "lectura de importe"))?;
    ExactMoney::from_parts(numerator, 10_u128.pow(scale), currency)
}

/// TNA en porcentaje, redondeada a dos decimales con coma: "40.5" → "40,50".
pub fn format_rate(text: &str) -> Result<String, DomainError> {
    let hundredths = parse_amount(text, Currency::Ars)?.rounded_minor();
    let sign = if hundredths < 0 { "-" } else { "" };
    let magnitude = hundredths.unsigned_abs();
    Ok(format!("{sign}{},{:02}", magnitude / 100, magnitude % 100))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lee_importes_exactos_sin_punto_flotante() {
        let amount = parse_amount("1234567.895", Currency::Ars).unwrap();
        assert_eq!(amount.rounded_minor(), 123_456_790);
        assert_eq!(
            parse_amount("-0.1", Currency::Usd).unwrap().rounded_minor(),
            -10
        );
        assert_eq!(parse_amount("0", Currency::Ars).unwrap().rounded_minor(), 0);
    }

    #[test]
    fn rechaza_formatos_inesperados() {
        for text in [
            "",
            "-",
            "1e5",
            "1.",
            ".5",
            "12,5",
            "null",
            "\"10\"",
            "1.0000000000001",
        ] {
            assert!(parse_amount(text, Currency::Ars).is_err(), "{text}");
        }
    }

    #[test]
    fn formatea_la_tasa_con_dos_decimales() {
        assert_eq!(format_rate("40.5").unwrap(), "40,50");
        assert_eq!(format_rate("32.125").unwrap(), "32,13");
        assert_eq!(format_rate("7").unwrap(), "7,00");
    }
}
