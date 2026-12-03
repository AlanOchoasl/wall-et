import { useEffect, useState } from "react";

import {
  getMonthlySummary,
  type MonthlySummaryDto,
} from "../../shared/api";
import { ServiceTotalsSummary } from "../services/ServiceTotalsSummary";
import { InvestmentsTable } from "./InvestmentsTable";

export type InvestmentsScreenProps = {
  month: string;
  refreshToken?: number;
  enabled?: boolean;
};

function errorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

type RequestState = {
  month: string;
  summary: MonthlySummaryDto | null;
  error: string | null;
  loading: boolean;
};

export function InvestmentsScreen({
  month,
  refreshToken = 0,
  enabled = true,
}: InvestmentsScreenProps) {
  const [request, setRequest] = useState<RequestState>({
    month,
    summary: null,
    error: null,
    loading: true,
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let current = true;

    getMonthlySummary(month)
      .then((value) => {
        if (current) {
          setRequest({
            month,
            summary: value,
            error: null,
            loading: false,
          });
        }
      })
      .catch((reason: unknown) => {
        if (current) {
          setRequest({
            month,
            summary: null,
            error: errorMessage(reason, "No se pudo cargar el resumen mensual."),
            loading: false,
          });
        }
      });

    return () => {
      current = false;
    };
  }, [month, refreshToken, enabled]);

  const visibleRequest = !enabled
    ? {
        month,
        summary: null,
        error: null,
        loading: false,
      }
    : request.month === month
      ? request
      : {
          month,
          summary: null,
          error: null,
          loading: true,
        };

  return (
    <section
      className="investments-screen"
      aria-labelledby="investments-title"
      aria-busy={visibleRequest.loading}
    >
      <h2 id="investments-title">Inversiones</h2>

      {visibleRequest.error ? (
        <p role="alert">
          No se pudo cargar el resumen mensual: {visibleRequest.error}
        </p>
      ) : null}

      {!visibleRequest.error ? (
        <ServiceTotalsSummary
          totals={visibleRequest.summary?.serviceTotals ?? null}
          error={null}
        />
      ) : null}

      {!visibleRequest.error ? (
        <InvestmentsTable
          investments={visibleRequest.summary?.investments ?? []}
          loading={visibleRequest.loading}
          error={null}
        />
      ) : null}
    </section>
  );
}
