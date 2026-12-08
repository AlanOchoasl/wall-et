import type { ExpenseSplitDto } from "../../shared/api";
import { formatExactMoney, formatMoney } from "../../shared/moneyDisplay";

/** Resumen para pegar en un chat; los asteriscos son negrita en WhatsApp. */
export function formatSplitMessage(split: ExpenseSplitDto): string {
  return [
    "*División de gastos*",
    `Total: ${formatMoney(split.total)} entre ${split.participants.length} personas`,
    `Cuota: ${formatExactMoney(split.share)} c/u`,
    "",
    "*Pagos*",
    ...split.participants.map(({ name, concept, paid }) =>
      concept
        ? `${name}: ${formatMoney(paid)} (${concept})`
        : `${name}: ${formatMoney(paid)}`,
    ),
    "",
    "*Transferencias*",
    ...split.transfers.map(
      ({ from, to, amount }) => `${from} → ${to}: ${formatMoney(amount)}`,
    ),
  ].join("\n");
}
