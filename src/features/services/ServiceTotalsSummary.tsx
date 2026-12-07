import type { ServiceRecordDto, ServiceTotalsDto } from "../../shared/api";
import { StatCard } from "../../shared/StatCard";
import { formatExactMoney, formatMoney } from "./formatServiceDisplay";

type ServiceTotalsSummaryProps = {
  totals: ServiceTotalsDto | null;
  error: string | null;
  services: ServiceRecordDto[] | null;
};

export function ServiceTotalsSummary({
  totals,
  error,
  services,
}: ServiceTotalsSummaryProps) {
  const shared = services?.filter((service) => service.sharedPeopleCount > 1);

  return (
    <section aria-label="Totales de servicios activos" aria-busy={!error && !totals ? "true" : undefined}>
      {error ? (
        <p className="feedback feedback--error" role="alert">No se pudieron cargar los totales: {error}</p>
      ) : null}

      {!error && !totals ? <p className="feedback feedback--status" role="status">Cargando totales…</p> : null}

      {!error && totals ? (
        <dl className="stat-cards">
          <StatCard
            label="Mi gasto"
            value={formatExactMoney(totals.ars.userShare)}
            detail={`En dólares: ${formatExactMoney(totals.usd.userShare)}`}
            dot="warning"
          />
          <StatCard
            label="Costo total"
            value={formatMoney(totals.ars.totalCost)}
            detail={`En dólares: ${formatMoney(totals.usd.totalCost)}`}
            dot="info"
          />
          <StatCard
            label="Servicios activos"
            value={services ? String(services.length) : "—"}
            detail={shared ? `Compartidos: ${shared.length}` : "Cargando…"}
            dot="success"
          />
        </dl>
      ) : null}
    </section>
  );
}
