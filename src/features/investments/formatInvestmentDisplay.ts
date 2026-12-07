import type { CoverageOutcomeDto } from "../../shared/api";
import { formatExactMoney } from "../../shared/moneyDisplay";

export function formatTna(tna: string): string {
  return `${tna} %`;
}

export function formatCoverageOutcome(outcome: CoverageOutcomeDto): string {
  switch (outcome.outcome) {
    case "covered":
      return "Cubierto";
    case "deficit":
      return `Déficit de: ${formatExactMoney(outcome.amount)}`;
    case "incompatible_currencies":
      return "Monedas incompatibles";
    case "zero_expenses":
      return "Gastos en cero";
  }
}
