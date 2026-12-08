import type {
  ServiceOverviewDto,
  ServiceRecordDto,
  ServiceTotalsDto,
} from "../../shared/api";
import { StatCard } from "../../shared/StatCard";
import {
  formatBillingDay,
  formatExactMoney,
  formatMoney,
} from "./formatServiceDisplay";
import { ServiceDistribution } from "./ServiceDistribution";

type ServiceTotalsSummaryProps = {
  totals: ServiceTotalsDto | null;
  overview: ServiceOverviewDto | null;
  error: string | null;
  services: ServiceRecordDto[] | null;
};

export function ServiceTotalsSummary({
  totals,
  overview,
  error,
  services,
}: ServiceTotalsSummaryProps) {
  const nextBilling = overview?.nextBilling ?? null;

  return (
    <section className="services-summary" aria-label="Totales de servicios activos" aria-busy={!error && !totals ? "true" : undefined}>
      {error ? (
        <p className="feedback feedback--error" role="alert">No se pudieron cargar los totales: {error}</p>
      ) : null}

      {!error && !totals ? <p className="feedback feedback--status" role="status">Cargando totales…</p> : null}

      {!error && totals ? (
        <dl className="stat-cards">
          <StatCard
            label="Mi gasto"
            value={formatExactMoney(totals.ars.userShare)}
            detail={[
              `En dólares: ${formatExactMoney(totals.usd.userShare)}`,
              services ? `Servicios activos: ${services.length}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            dot="warning"
          />
          <StatCard
            label="Costo total"
            value={formatMoney(totals.ars.totalCost)}
            detail={`En dólares: ${formatMoney(totals.usd.totalCost)}`}
            dot="info"
          />
          <StatCard
            label="Próximo cobro"
            value={formatBillingDay(nextBilling?.day ?? null)}
            detail={
              nextBilling
                ? nextBilling.services
                    .map(({ name, myShare }) => `${name}: ${formatExactMoney(myShare)}`)
                    .join(" · ")
                : "Sin días de cobro cargados"
            }
            dot="success"
          />
        </dl>
      ) : null}

      {!error && totals && overview && services ? (
        <ServiceDistribution overview={overview} services={services} />
      ) : null}
    </section>
  );
}
