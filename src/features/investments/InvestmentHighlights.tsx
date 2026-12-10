import type { AnnualSummaryDto, MonthResultDto } from "../../shared/api";
import { formatExactMoney, formatSignedMoney } from "../../shared/moneyDisplay";
import { StatCard } from "../../shared/StatCard";
import {
  currentMonthCode,
  formatMonthLabel,
  formatMonthName,
  formatTna,
} from "./formatInvestmentDisplay";

const NO_DATA = "—";
const NO_INVESTMENTS = "Sin cauciones en pesos";

function CoverageCard({
  result,
  expenses,
}: {
  result: MonthResultDto | null;
  expenses: string;
}) {
  const label = "Cobertura mensual";

  if (!result) {
    return <StatCard label={label} value={NO_DATA} detail={NO_INVESTMENTS} dot="success" />;
  }
  if (result.balance) {
    const covered = result.coverage.outcome === "covered";
    return (
      <StatCard
        label={label}
        value={formatSignedMoney(result.balance)}
        detail={`${covered ? "Superávit" : "Déficit"} · Tras gastos de ${expenses}`}
        dot={covered ? "success" : "error"}
        tone={covered ? "success" : "error"}
      />
    );
  }
  return result.coverage.outcome === "zero_expenses" ? (
    <StatCard label={label} value={NO_DATA} detail="Gastos en cero" dot="warning" />
  ) : (
    <StatCard
      label={label}
      value={NO_DATA}
      detail="Monedas incompatibles · Hay gastos en dólares"
      dot="warning"
    />
  );
}

/** El mes actual o, si no tiene cauciones, el último mes cargado del ejercicio. */
export function pickReferenceMonth(summary: AnnualSummaryDto) {
  const loaded = summary.months.filter((month) => month.result);
  return loaded.find((month) => month.month === currentMonthCode()) ?? loaded.at(-1);
}

export function InvestmentHighlights({ summary }: { summary: AnnualSummaryDto }) {
  const loaded = summary.months.filter((month) => month.result);
  const reference = pickReferenceMonth(summary);
  const result = reference?.result ?? null;
  const [first, last] = [loaded.at(0), loaded.at(-1)].map((month) =>
    month ? formatMonthName(month.month).slice(0, 3) : "",
  );

  return (
    <section aria-label="Resumen del ejercicio">
      <dl className="stat-cards">
        <StatCard
          label="Interés neto del mes"
          value={result ? formatSignedMoney(result.netYield) : NO_DATA}
          detail={
            reference
              ? `${formatMonthLabel(reference.month)} · Tras impuestos`
              : NO_INVESTMENTS
          }
          dot="lime"
        />
        <StatCard
          label="TNA ponderada"
          value={summary.averageTna ? formatTna(summary.averageTna) : NO_DATA}
          detail={
            loaded.length === 0
              ? NO_INVESTMENTS
              : first === last
                ? first
                : `${first} – ${last}`
          }
          dot="info"
        />
        <CoverageCard
          result={result}
          expenses={formatExactMoney(summary.serviceTotals.ars.userShare)}
        />
      </dl>
    </section>
  );
}
