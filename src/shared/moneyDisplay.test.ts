import { describe, expect, it } from "vitest";

import {
  formatExactMoney,
  formatMinorUnits,
  formatMoney,
  formatSignedMoney,
} from "./moneyDisplay";

describe("formatMinorUnits", () => {
  it("conserva el comportamiento existente para importes positivos", () => {
    expect(formatMinorUnits("10000", "ARS")).toBe("$100,00");
    expect(formatMinorUnits("0002000", "USD")).toBe("US$ 20,00");
    expect(formatMinorUnits("0", "ARS")).toBe("$0,00");
  });

  it("formatea importes negativos", () => {
    expect(formatMinorUnits("-10000", "ARS")).toBe("-$100,00");
    expect(formatMinorUnits("-1", "USD")).toBe("-US$ 0,01");
    expect(formatMinorUnits("-0", "ARS")).toBe("$0,00");
  });

  it("conserva precisión en importes grandes", () => {
    expect(formatMinorUnits("123456789012345678901234", "ARS")).toBe(
      "$1.234.567.890.123.456.789.012,34",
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
      "-US$ 5,00",
    );
    expect(
      formatExactMoney({
        numeratorMinor: "10000",
        denominator: "3",
        roundedMinor: "3333",
        currencyCode: "ARS",
      }),
    ).toBe("$33,33");
  });

  it("antepone el signo solo a los importes positivos", () => {
    const signed = (roundedMinor: string) =>
      formatSignedMoney({ numeratorMinor: roundedMinor, denominator: "1", roundedMinor, currencyCode: "ARS" });

    expect(["123456", "0", "-5"].map(signed)).toEqual(["+$1.234,56", "$0,00", "-$0,05"]);
  });
});
