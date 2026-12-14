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

/// Cociente exacto de dos números de IOL como importe: ("1810000", "1520.75") → $1.190,20…
/// Devuelve None si el divisor no es positivo.
pub fn ratio_amount(
    numerator: &str,
    denominator: &str,
    currency: Currency,
) -> Result<Option<ExactMoney>, DomainError> {
    let (top, top_scale) = parse(numerator)?;
    let (bottom, bottom_scale) = parse(denominator)?;
    if bottom <= 0 {
        return Ok(None);
    }
    let overflow = || DomainError::arithmetic_overflow("iol", "cociente");
    let numerator_minor = top
        .checked_mul(10_i128.pow(bottom_scale))
        .and_then(|value| value.checked_mul(100))
        .ok_or_else(overflow)?;
    let denominator = u128::try_from(bottom)
        .ok()
        .and_then(|value| value.checked_mul(10_u128.pow(top_scale)))
        .ok_or_else(overflow)?;
    ExactMoney::from_parts(numerator_minor, denominator, currency).map(Some)
}

/// TNA en centésimos de punto: "32.125" → 3213.
pub fn rate_hundredths(text: &str) -> Result<i128, DomainError> {
    Ok(parse_amount(text, Currency::Ars)?.rounded_minor())
}

/// TNA mínima que escribe el usuario ("35", "35,5" o "35.50") en centésimos.
pub fn parse_rate_input(text: &str) -> Result<i128, DomainError> {
    let invalid = || {
        DomainError::validation(
            "threshold",
            "Escribí una TNA entre 0 y 1000, por ejemplo 35,5.",
        )
    };
    let normalized = text.trim().replace(',', ".");
    let (digits, scale) = parse(&normalized).map_err(|_| invalid())?;
    if digits < 0 || scale > 2 {
        return Err(invalid());
    }
    let hundredths = digits * 10_i128.pow(2 - scale);
    if hundredths > 100_000 {
        return Err(invalid());
    }
    Ok(hundredths)
}

/// Centésimos de TNA con coma: 3550 → "35,50".
pub fn format_hundredths(hundredths: i128) -> String {
    let sign = if hundredths < 0 { "-" } else { "" };
    let magnitude = hundredths.unsigned_abs();
    format!("{sign}{},{:02}", magnitude / 100, magnitude % 100)
}

/// Cantidad de un activo con separador de miles y hasta 4 decimales: "1500.5" → "1.500,5".
pub fn format_quantity(text: &str) -> Result<String, DomainError> {
    let (digits, scale) = parse(text)?;
    let (digits, scale) = if scale > 4 {
        // Se redondea a 4 decimales (mitad hacia arriba, en magnitud).
        let factor = 10_i128.pow(scale - 4);
        let magnitude = digits.abs();
        let rounded = (magnitude + factor / 2) / factor;
        (if digits < 0 { -rounded } else { rounded }, 4)
    } else {
        (digits, scale)
    };
    let sign = if digits < 0 { "-" } else { "" };
    let text = digits.unsigned_abs().to_string();
    let scale = scale as usize;
    let padded = format!("{text:0>width$}", width = scale + 1);
    let (integer, fraction) = padded.split_at(padded.len() - scale);
    let mut grouped = String::new();
    for (index, character) in integer.chars().enumerate() {
        if index > 0 && (integer.len() - index) % 3 == 0 {
            grouped.push('.');
        }
        grouped.push(character);
    }
    let fraction = fraction.trim_end_matches('0');
    Ok(if fraction.is_empty() {
        format!("{sign}{grouped}")
    } else {
        format!("{sign}{grouped},{fraction}")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn calcula_el_cociente_exacto() {
        let rate = ratio_amount("1810000", "1520.75", Currency::Ars)
            .unwrap()
            .unwrap();
        assert_eq!(rate.rounded_minor(), 119_020);
        assert!(ratio_amount("1", "0", Currency::Ars).unwrap().is_none());
        assert!(ratio_amount("1", "-2", Currency::Ars).unwrap().is_none());
    }

    #[test]
    fn lee_la_tna_minima_del_usuario() {
        assert_eq!(parse_rate_input("35").unwrap(), 3500);
        assert_eq!(parse_rate_input(" 35,5 ").unwrap(), 3550);
        assert_eq!(parse_rate_input("35.25").unwrap(), 3525);
        for text in ["", "-1", "35,555", "abc", "1000,01", "35,"] {
            assert!(parse_rate_input(text).is_err(), "{text}");
        }
        assert_eq!(rate_hundredths("32.125").unwrap(), 3213);
        assert_eq!(format_hundredths(3550), "35,50");
    }

    #[test]
    fn formatea_cantidades_de_activos() {
        assert_eq!(format_quantity("1500").unwrap(), "1.500");
        assert_eq!(format_quantity("1234567.5").unwrap(), "1.234.567,5");
        assert_eq!(format_quantity("0.123456").unwrap(), "0,1235");
        assert_eq!(format_quantity("-12.10").unwrap(), "-12,1");
        assert_eq!(format_quantity("0").unwrap(), "0");
    }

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
