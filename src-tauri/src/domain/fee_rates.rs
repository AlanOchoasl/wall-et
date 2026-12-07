//! Tarifas de una caución (D-042), como enteros en partes por millón.

use crate::domain::error::DomainError;
#[cfg(test)]
use crate::domain::money::Currency;

/// Partes por millón de un punto porcentual.
const PPM_PER_PERCENT: u32 = 10_000;
const MAX_PPM: u32 = 100 * PPM_PER_PERCENT;
const MAX_DECIMALS: usize = 4;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FeeRates {
    commission_ppm: u32,
    market_fee_ppm: u32,
    vat_ppm: u32,
}

impl FeeRates {
    /// Valores que siembra la migración 2.
    #[cfg(test)]
    pub(crate) const fn default_for(currency: Currency) -> Self {
        Self {
            commission_ppm: match currency {
                Currency::Ars => 18_000,
                Currency::Usd => 4_000,
            },
            market_fee_ppm: 450,
            vat_ppm: 210_000,
        }
    }

    pub fn parse(commission: &str, market_fee: &str, vat: &str) -> Result<Self, DomainError> {
        Ok(Self {
            commission_ppm: parse_percent(commission, "commission")?,
            market_fee_ppm: parse_percent(market_fee, "marketFee")?,
            vat_ppm: parse_percent(vat, "vat")?,
        })
    }

    pub fn from_ppm(
        commission_ppm: u32,
        market_fee_ppm: u32,
        vat_ppm: u32,
    ) -> Result<Self, DomainError> {
        for (value, field) in [
            (commission_ppm, "commission"),
            (market_fee_ppm, "marketFee"),
            (vat_ppm, "vat"),
        ] {
            validate_ppm(value, field)?;
        }

        Ok(Self {
            commission_ppm,
            market_fee_ppm,
            vat_ppm,
        })
    }

    /// Comisión anual sobre el capital.
    pub const fn commission_ppm(&self) -> u32 {
        self.commission_ppm
    }

    /// Derechos de mercado por cada 90 días sobre el capital más el interés.
    pub const fn market_fee_ppm(&self) -> u32 {
        self.market_fee_ppm
    }

    /// IVA sobre la comisión y sobre los derechos.
    pub const fn vat_ppm(&self) -> u32 {
        self.vat_ppm
    }
}

/// Muestra el porcentaje con dos decimales como mínimo y cuatro como máximo.
pub fn format_percent(ppm: u32) -> String {
    let text = format!("{},{:04}", ppm / PPM_PER_PERCENT, ppm % PPM_PER_PERCENT);
    let minimum = text.len() - 2;
    let trimmed = text.trim_end_matches('0').len();

    text[..trimmed.max(minimum)].to_owned()
}

fn validate_ppm(value: u32, field: &'static str) -> Result<u32, DomainError> {
    if value > MAX_PPM {
        return Err(DomainError::validation(
            field,
            "La tarifa no puede superar el 100 %.",
        ));
    }
    Ok(value)
}

fn parse_percent(value: &str, field: &'static str) -> Result<u32, DomainError> {
    let (major, fraction) = match value.split_once([',', '.']) {
        Some((major, fraction)) => (major, Some(fraction)),
        None => (value, None),
    };
    let is_digits = |text: &str| !text.is_empty() && text.bytes().all(|byte| byte.is_ascii_digit());

    if !is_digits(major)
        || fraction.is_some_and(|text| !is_digits(text) || text.len() > MAX_DECIMALS)
    {
        return Err(DomainError::validation(
            field,
            "Ingresá un porcentaje válido con hasta cuatro decimales.",
        ));
    }

    let digits = format!("{major}{:0<4}", fraction.unwrap_or_default());
    // Solo quedan dígitos: el único error posible es un valor demasiado grande.
    validate_ppm(digits.parse().unwrap_or(u32::MAX), field)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn interpreta_porcentajes_con_hasta_cuatro_decimales() {
        for (text, ppm) in [
            ("0", 0),
            ("1,8", 18_000),
            ("1.80", 18_000),
            ("0,045", 450),
            ("0,0001", 1),
            ("21", 210_000),
            ("100", 1_000_000),
        ] {
            let rates = FeeRates::parse(text, "0", "0").unwrap();
            assert_eq!(rates.commission_ppm(), ppm, "{text}");
        }
    }

    #[test]
    fn rechaza_porcentajes_invalidos_indicando_el_campo() {
        for text in [
            "",
            "-1",
            "+1",
            ",5",
            "1,",
            "1,2,3",
            "1 ",
            "a",
            "0,00001",
            "100,0001",
            "99999999999999999999",
        ] {
            let error = FeeRates::parse("0", text, "0").unwrap_err();
            assert!(
                matches!(
                    error,
                    DomainError::Validation {
                        field: "marketFee",
                        ..
                    }
                ),
                "{text}"
            );
        }
        assert!(FeeRates::from_ppm(0, 0, 1_000_001).is_err());
    }

    #[test]
    fn muestra_entre_dos_y_cuatro_decimales() {
        for (ppm, text) in [
            (0, "0,00"),
            (18_000, "1,80"),
            (450, "0,045"),
            (1, "0,0001"),
            (210_000, "21,00"),
        ] {
            assert_eq!(format_percent(ppm), text);
        }
    }
}
