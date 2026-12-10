use crate::domain::error::DomainError;

pub const CARD_COLORS: [&str; 8] = [
    "violet", "blue", "sky", "teal", "green", "orange", "rose", "graphite",
];
const MAX_ISSUER_CHARS: usize = 40;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CardNetwork {
    Visa,
    Mastercard,
}

impl CardNetwork {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Visa => "visa",
            Self::Mastercard => "mastercard",
        }
    }

    pub fn parse(value: &str) -> Result<Self, DomainError> {
        match value {
            "visa" => Ok(Self::Visa),
            "mastercard" => Ok(Self::Mastercard),
            _ => Err(DomainError::validation(
                "network",
                "Elegí Visa o Mastercard.",
            )),
        }
    }
}

/// Vencimiento como año y mes; se escribe MM/AA (D-051).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct CardExpiry {
    year: u16,
    month: u8,
}

impl CardExpiry {
    pub fn parse_display(value: &str) -> Result<Self, DomainError> {
        let invalid =
            || DomainError::validation("expiry", "Usá el formato MM/AA, por ejemplo 09/27.");
        let (month, year) = value.trim().split_once('/').ok_or_else(invalid)?;
        if month.len() != 2 || year.len() != 2 {
            return Err(invalid());
        }
        let month: u8 = month.parse().map_err(|_| invalid())?;
        let year: u16 = year.parse().map_err(|_| invalid())?;
        if !(1..=12).contains(&month) {
            return Err(invalid());
        }
        Ok(Self {
            year: 2000 + year,
            month,
        })
    }

    /// Formato guardado: AAAA-MM.
    pub fn parse_stored(value: &str) -> Result<Self, DomainError> {
        let invalid =
            || DomainError::persistence(format!("vencimiento guardado inválido: {value}"));
        let (year, month) = value.split_once('-').ok_or_else(invalid)?;
        let year: u16 = year.parse().map_err(|_| invalid())?;
        let month: u8 = month.parse().map_err(|_| invalid())?;
        if !(1..=12).contains(&month) {
            return Err(invalid());
        }
        Ok(Self { year, month })
    }

    pub fn from_year_month(year: u16, month: u8) -> Self {
        Self { year, month }
    }

    pub fn to_stored(self) -> String {
        format!("{:04}-{:02}", self.year, self.month)
    }

    pub fn to_display(self) -> String {
        format!("{:02}/{:02}", self.month, self.year % 100)
    }

    /// Una tarjeta vence al terminar su mes.
    pub fn is_expired_at(self, current: Self) -> bool {
        self < current
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DebitCardData {
    pub issuer: String,
    pub last_four: String,
    pub network: CardNetwork,
    pub expiry: CardExpiry,
    pub alias: Option<String>,
    pub cbu: Option<String>,
    pub color: String,
}

pub struct DebitCardInput<'a> {
    pub issuer: &'a str,
    pub last_four: &'a str,
    pub network: &'a str,
    pub expiry: &'a str,
    pub alias: Option<&'a str>,
    pub cbu: Option<&'a str>,
    pub color: &'a str,
}

fn parse_issuer(value: &str) -> Result<String, DomainError> {
    let issuer = value.trim();
    if issuer.is_empty() {
        return Err(DomainError::validation(
            "issuer",
            "Ingresá la empresa de la tarjeta.",
        ));
    }
    if issuer.chars().count() > MAX_ISSUER_CHARS {
        return Err(DomainError::validation(
            "issuer",
            "Usá hasta 40 caracteres.",
        ));
    }
    Ok(issuer.to_owned())
}

fn parse_last_four(value: &str) -> Result<String, DomainError> {
    let digits = value.trim();
    if digits.len() == 4 && digits.bytes().all(|byte| byte.is_ascii_digit()) {
        Ok(digits.to_owned())
    } else {
        Err(DomainError::validation(
            "lastFour",
            "Ingresá los últimos 4 números de la tarjeta.",
        ))
    }
}

fn parse_alias(value: Option<&str>) -> Result<Option<String>, DomainError> {
    let Some(alias) = value.map(str::trim).filter(|alias| !alias.is_empty()) else {
        return Ok(None);
    };
    let valid_chars = alias
        .chars()
        .all(|char| char.is_ascii_alphanumeric() || char == '.' || char == '-');
    if (6..=20).contains(&alias.len()) && valid_chars {
        Ok(Some(alias.to_owned()))
    } else {
        Err(DomainError::validation(
            "alias",
            "El alias tiene entre 6 y 20 letras, números, puntos o guiones.",
        ))
    }
}

fn parse_cbu(value: Option<&str>) -> Result<Option<String>, DomainError> {
    let Some(raw) = value else {
        return Ok(None);
    };
    let cbu: String = raw.chars().filter(|char| !char.is_whitespace()).collect();
    if cbu.is_empty() {
        return Ok(None);
    }
    if cbu.len() == 22 && cbu.bytes().all(|byte| byte.is_ascii_digit()) {
        Ok(Some(cbu))
    } else {
        Err(DomainError::validation(
            "cbu",
            "El CBU o CVU tiene 22 números.",
        ))
    }
}

fn parse_color(value: &str) -> Result<String, DomainError> {
    if CARD_COLORS.contains(&value) {
        Ok(value.to_owned())
    } else {
        Err(DomainError::validation(
            "color",
            "Elegí un color de la lista.",
        ))
    }
}

impl DebitCardData {
    pub fn parse(input: DebitCardInput<'_>) -> Result<Self, DomainError> {
        Ok(Self {
            issuer: parse_issuer(input.issuer)?,
            last_four: parse_last_four(input.last_four)?,
            network: CardNetwork::parse(input.network)?,
            expiry: CardExpiry::parse_display(input.expiry)?,
            alias: parse_alias(input.alias)?,
            cbu: parse_cbu(input.cbu)?,
            color: parse_color(input.color)?,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input<'a>() -> DebitCardInput<'a> {
        DebitCardInput {
            issuer: "  Brubank ",
            last_four: "4253",
            network: "visa",
            expiry: "09/27",
            alias: Some(" mi.alias.bru "),
            cbu: Some("1430001 713000000000123"),
            color: "violet",
        }
    }

    fn field_of(error: DomainError) -> &'static str {
        match error {
            DomainError::Validation { field, .. } => field,
            other => panic!("unexpected error: {other:?}"),
        }
    }

    #[test]
    fn normaliza_una_tarjeta_valida() {
        let card = DebitCardData::parse(input()).unwrap();
        assert_eq!(card.issuer, "Brubank");
        assert_eq!(card.expiry.to_stored(), "2027-09");
        assert_eq!(card.expiry.to_display(), "09/27");
        assert_eq!(card.alias.as_deref(), Some("mi.alias.bru"));
        assert_eq!(card.cbu.as_deref(), Some("1430001713000000000123"));
    }

    #[test]
    fn alias_y_cbu_son_opcionales() {
        let card = DebitCardData::parse(DebitCardInput {
            alias: Some("  "),
            cbu: None,
            ..input()
        })
        .unwrap();
        assert_eq!((card.alias, card.cbu), (None, None));
    }

    #[test]
    fn rechaza_cada_dato_invalido_en_su_campo() {
        let cases = [
            (
                DebitCardInput {
                    issuer: " ",
                    ..input()
                },
                "issuer",
            ),
            (
                DebitCardInput {
                    issuer: &"x".repeat(41),
                    ..input()
                },
                "issuer",
            ),
            (
                DebitCardInput {
                    last_four: "425",
                    ..input()
                },
                "lastFour",
            ),
            (
                DebitCardInput {
                    last_four: "42a3",
                    ..input()
                },
                "lastFour",
            ),
            (
                DebitCardInput {
                    network: "amex",
                    ..input()
                },
                "network",
            ),
            (
                DebitCardInput {
                    expiry: "13/27",
                    ..input()
                },
                "expiry",
            ),
            (
                DebitCardInput {
                    expiry: "9/27",
                    ..input()
                },
                "expiry",
            ),
            (
                DebitCardInput {
                    alias: Some("corto"),
                    ..input()
                },
                "alias",
            ),
            (
                DebitCardInput {
                    alias: Some("con espacio"),
                    ..input()
                },
                "alias",
            ),
            (
                DebitCardInput {
                    cbu: Some("123"),
                    ..input()
                },
                "cbu",
            ),
            (
                DebitCardInput {
                    color: "dorado",
                    ..input()
                },
                "color",
            ),
        ];
        for (case, field) in cases {
            assert_eq!(field_of(DebitCardData::parse(case).unwrap_err()), field);
        }
    }

    #[test]
    fn vence_al_terminar_su_mes() {
        let expiry = CardExpiry::parse_display("12/26").unwrap();
        assert!(!expiry.is_expired_at(CardExpiry::from_year_month(2026, 12)));
        assert!(expiry.is_expired_at(CardExpiry::from_year_month(2027, 1)));
    }
}
