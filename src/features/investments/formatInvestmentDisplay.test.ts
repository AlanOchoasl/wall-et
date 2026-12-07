import type {
  CoverageOutcomeDto,
  ExactMoneyDto,
} from "../../shared/api";
import {
  formatCoverageOutcome,
  formatTna,
} from "./formatInvestmentDisplay";

function exact(
  numeratorMinor: string,
  denominator: string,
  currencyCode: ExactMoneyDto["currencyCode"],
  roundedMinor = numeratorMinor,
): ExactMoneyDto {
  return { numeratorMinor, denominator, roundedMinor, currencyCode };
}

describe("formatTna", () => {
  it("muestra la TNA recibida sin convertirla", () => {
    expect(formatTna("25,50")).toBe("25,50 %");
    expect(formatTna("0,00")).toBe("0,00 %");
  });
});

describe("formatCoverageOutcome", () => {
  it("usa el texto definitivo para cobertura y déficit", () => {
    const deficit: CoverageOutcomeDto = {
      outcome: "deficit",
      amount: exact("150000", "1", "ARS"),
    };

    expect(formatCoverageOutcome({ outcome: "covered" })).toBe("Cubierto");
    expect(formatCoverageOutcome(deficit)).toBe("Déficit de: ARS 1500,00");
    expect(formatCoverageOutcome({ outcome: "covered" })).not.toBe(
      "¡Sí cubre!",
    );
  });

  it("muestra código de moneda e importe redondeado en el déficit", () => {
    expect(
      formatCoverageOutcome({
        outcome: "deficit",
        amount: exact("10000", "3", "ARS", "3333"),
      }),
    ).toBe("Déficit de: ARS 33,33");
    expect(
      formatCoverageOutcome({
        outcome: "deficit",
        amount: exact("25050", "1", "USD"),
      }),
    ).toBe("Déficit de: USD 250,50");
  });

  it("muestra estados sin veredicto", () => {
    expect(
      formatCoverageOutcome({ outcome: "incompatible_currencies" }),
    ).toBe("Monedas incompatibles");
    expect(formatCoverageOutcome({ outcome: "zero_expenses" })).toBe(
      "Gastos en cero",
    );
  });
});
