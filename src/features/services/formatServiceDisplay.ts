export {
  formatExactMoney,
  formatMinorUnits,
  formatMoney,
} from "../../shared/moneyDisplay";

export function formatOptional(value: string | null): string {
  return value ?? "—";
}

export function formatBillingDay(day: number | null): string {
  return day === null ? "—" : `Día ${day}`;
}

export function formatCard(lastFour: string | null): string {
  return lastFour === null ? "—" : `****${lastFour}`;
}
