import { describe, expect, it } from "vitest";

import {
  formatBillingDay,
  formatCard,
  formatExactMoney,
  formatMinorUnits,
  formatMoney,
  formatOptional,
} from "./formatServiceDisplay";

describe("formatMinorUnits", () => {
  it("formatea centavos en ARS", () => {
    expect(formatMinorUnits("10000", "ARS")).toBe("$100,00");
  });

  it("formatea centavos en USD", () => {
    expect(formatMinorUnits("2000", "USD")).toBe("US$ 20,00");
  });

  it("muestra cero", () => {
    expect(formatMinorUnits("0", "ARS")).toBe("$0,00");
  });

  it("normaliza ceros iniciales", () => {
    expect(formatMinorUnits("00010000", "ARS")).toBe("$100,00");
  });

  it("conserva precisión en importes grandes", () => {
    expect(formatMinorUnits("123456789012345678901234", "ARS")).toBe(
      "$1.234.567.890.123.456.789.012,34",
    );
  });

  it("rechaza un valor que no sea entero", () => {
    expect(() => formatMinorUnits("12,34", "ARS")).toThrow(/minorUnits/);
  });
});

describe("formatMoney y formatExactMoney", () => {
  it("formatea un DTO de importe", () => {
    expect(
      formatMoney({ minorUnits: "1000000", currencyCode: "ARS" }),
    ).toBe("$10.000,00");
  });

  it("muestra el importe redondeado de una fracción exacta", () => {
    expect(
      formatExactMoney({
        numeratorMinor: "10000",
        denominator: "3",
        roundedMinor: "3333",
        currencyCode: "ARS",
      }),
    ).toBe("$33,33");
  });
});

describe("formatOptional", () => {
  it("muestra un guion cuando las notas son nulas", () => {
    expect(formatOptional(null)).toBe("—");
  });

  it("conserva las notas existentes", () => {
    expect(formatOptional("familiar")).toBe("familiar");
  });
});

describe("datos opcionales", () => {
  it("muestra el día de cobro y los últimos dígitos, o un guion", () => {
    expect(formatBillingDay(20)).toBe("Día 20");
    expect(formatBillingDay(null)).toBe("—");
    expect(formatCard("0982")).toBe("****0982");
    expect(formatCard(null)).toBe("—");
  });
});
