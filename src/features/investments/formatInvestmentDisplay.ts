import type { CoverageOutcomeDto } from "../../shared/api";
import { formatExactMoney } from "../../shared/moneyDisplay";

export function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-");
  const date = new Date(Date.UTC(Number(year), Number(monthNumber) - 1, 1));
  const label = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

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
