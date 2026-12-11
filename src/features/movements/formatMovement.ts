import type { DebitCardDto, MovementDto } from "../../shared/api";
import { formatMoney } from "../../shared/moneyDisplay";

/** Fecha de hoy en formato AAAA-MM-DD, según el reloj local. */
export function todayCode(): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** "Jueves 10 de diciembre". */
export function formatDayLabel(date: string): string {
  const label = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(",", "");
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
}

export function movementTitle(movement: MovementDto): string {
  return movement.description ?? movement.category ?? (movement.kind === "income" ? "Ingreso" : "Gasto");
}

export function cardLabel(card: DebitCardDto): string {
  return `${card.issuer} •• ${card.lastFour}`;
}

/** "+$1.000,00" para ingresos y "−$1.000,00" para gastos. */
export function formatMovementAmount(movement: MovementDto): string {
  return `${movement.kind === "income" ? "+" : "−"}${formatMoney(movement.amount)}`;
}

/** Agrupa por día manteniendo el orden recibido. */
export function groupByDay(movements: MovementDto[]): { date: string; movements: MovementDto[] }[] {
  const groups: { date: string; movements: MovementDto[] }[] = [];
  for (const movement of movements) {
    const last = groups.at(-1);
    if (last?.date === movement.date) {
      last.movements.push(movement);
    } else {
      groups.push({ date: movement.date, movements: [movement] });
    }
  }
  return groups;
}
