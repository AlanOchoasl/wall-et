import { describe, expect, it } from "vitest";

import {
  formatExactMoney,
  formatMinorUnits,
  formatMoney,
} from "./moneyDisplay";

describe("formatMinorUnits", () => {
  it("conserva el comportamiento existente para importes positivos", () => {
    expect(formatMinorUnits("10000", "ARS")).toBe("ARS 100,00");
    expect(formatMinorUnits("0002000", "USD")).toBe("USD 20,00");
    expect(formatMinorUnits("0", "ARS")).toBe("ARS 0,00");
  });

  it("formatea importes negativos", () => {
    expect(formatMinorUnits("-10000", "ARS")).toBe("ARS -100,00");
    expect(formatMinorUnits("-1", "USD")).toBe("USD -0,01");
    expect(formatMinorUnits("-0", "ARS")).toBe("ARS 0,00");
  });

  it("conserva precisión en importes grandes", () => {
    expect(formatMinorUnits("123456789012345678901234", "ARS")).toBe(
      "ARS 1234567890123456789012,34",
    );
  });

  it("rechaza valores que no sean enteros con signo", () => {
    expect(() => formatMinorUnits("12,34", "ARS")).toThrow(/minorUnits/);
    expect(() => formatMinorUnits("+100", "ARS")).toThrow(/minorUnits/);
  });
});

describe("formatMoney y formatExactMoney", () => {
  it("formatea DTOs con su propia moneda", () => {
    expect(formatMoney({ minorUnits: "-500", currencyCode: "USD" })).toBe(
      "USD -5,00",
    );
    expect(
      formatExactMoney({
        numeratorMinor: "10000",
        denominator: "3",
        roundedMinor: "3333",
        currencyCode: "ARS",
      }),
    ).toBe("ARS 33,33");
  });
});
