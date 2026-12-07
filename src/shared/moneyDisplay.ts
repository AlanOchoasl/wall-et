import type { CurrencyCode, ExactMoneyDto, MoneyDto } from "./api";

const SIGNED_INTEGER_PATTERN = /^-?\d+$/;

function normalizeSignedInteger(value: string, field: string): string {
  if (!SIGNED_INTEGER_PATTERN.test(value)) {
    throw new Error(`${field} no es un valor entero válido.`);
  }

  const isNegative = value.startsWith("-");
  const digits = value.replace(/^-/, "").replace(/^0+(?=\d)/, "");

  if (!isNegative || digits === "0") {
    return digits;
  }

  return `-${digits}`;
}

export function formatMinorUnits(
  minorUnits: string,
  currencyCode: CurrencyCode,
): string {
  const normalized = normalizeSignedInteger(minorUnits, "minorUnits");
  const sign = normalized.startsWith("-") ? "-" : "";
  const digits = normalized.replace(/^-/, "");
  const padded = digits.padStart(3, "0");
  const integerPart = padded.slice(0, -2);
  const fractionPart = padded.slice(-2);

  return `${currencyCode} ${sign}${integerPart},${fractionPart}`;
}

export function formatMoney(value: MoneyDto): string {
  return formatMinorUnits(value.minorUnits, value.currencyCode);
}

export function formatExactMoney(value: ExactMoneyDto): string {
  return formatMinorUnits(value.roundedMinor, value.currencyCode);
}
