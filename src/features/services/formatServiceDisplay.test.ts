import { describe, expect, it } from "vitest";

import {
  formatExactMoney,
  formatMinorUnits,
  formatMoney,
  formatNotes,
  formatServiceStatus,
} from "./formatServiceDisplay";

describe("formatMinorUnits", () => {
  it("formatea centavos en ARS", () => {
    expect(formatMinorUnits("10000", "ARS")).toBe("ARS 100,00");
  });

  it("formatea centavos en USD", () => {
    expect(formatMinorUnits("2000", "USD")).toBe("USD 20,00");
  });

  it("muestra cero", () => {
    expect(formatMinorUnits("0", "ARS")).toBe("ARS 0,00");
  });

  it("normaliza ceros iniciales", () => {
    expect(formatMinorUnits("00010000", "ARS")).toBe("ARS 100,00");
  });

  it("conserva precisión en importes grandes", () => {
    expect(formatMinorUnits("123456789012345678901234", "ARS")).toBe(
      "ARS 1234567890123456789012,34",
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
    ).toBe("ARS 10000,00");
  });

  it("muestra el importe redondeado de una fracción exacta", () => {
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

describe("formatNotes", () => {
  it("muestra un guion cuando las notas son nulas", () => {
    expect(formatNotes(null)).toBe("—");
  });

  it("conserva las notas existentes", () => {
    expect(formatNotes("familiar")).toBe("familiar");
  });
});

describe("formatServiceStatus", () => {
  it("muestra Activo para servicios activos", () => {
    expect(formatServiceStatus("active")).toBe("Activo");
  });

  it("muestra Congelado para servicios congelados", () => {
    expect(formatServiceStatus("frozen")).toBe("Congelado");
  });
});
