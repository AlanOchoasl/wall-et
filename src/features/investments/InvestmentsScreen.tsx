import { useEffect, useState } from "react";

import {
  clearAnnualInvestments,
  deleteInvestment,
  exportAnnualSummary,
  getAnnualSummary,
  type AnnualSummaryDto,
  type InvestmentDraftDto,
  type InvestmentSummaryDto,
} from "../../shared/api";
import { IS_WEB } from "../../shared/platform";
import { RepoActivities } from "../iol/RepoActivities";
import { DeleteConfirmationModal } from "../../shared/DeleteConfirmationModal";
import { formatMoney } from "../../shared/moneyDisplay";
import { formatMonthLabel, formatTna } from "./formatInvestmentDisplay";
import { InvestmentHighlights } from "./InvestmentHighlights";
import { InvestmentsTable } from "./InvestmentsTable";
import { FeeRatesModal } from "./FeeRatesModal";
import { InvestmentFormModal } from "./InvestmentFormModal";

export type InvestmentsScreenProps = {
  refreshToken?: number;
  enabled?: boolean;
};

function errorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

function deleteMessage({ record }: InvestmentSummaryDto): string {
  const month = formatMonthLabel(record.month).toLowerCase();
  return `¿Eliminar la caución de ${month} por ${formatMoney(record.capital)}, con TNA de ${formatTna(record.tna)} y plazo de ${record.termDays} días? Esta acción no se puede deshacer.`;
}

function currentYear(): string {
  return String(new Date().getFullYear());
}

function normalizeYear(value: string): string | null {
  const trimmed = value.trim();
  return /^\d{4}$/.test(trimmed) ? trimmed : null;
}

function buildYearOptions(selectedYear: string): string[] {
  const current = Number.parseInt(currentYear(), 10);
  const selected = Number.parseInt(selectedYear, 10);
  const min = Math.min(current - 5, Number.isNaN(selected) ? current : selected);
  const max = Math.max(current + 1, Number.isNaN(selected) ? current : selected);
  const years: string[] = [];
  for (let year = max; year >= min; year -= 1) {
    years.push(String(year));
  }
  return years;
}

type RequestState = {
  year: string;
  refreshToken: number;
  summary: AnnualSummaryDto | null;
  error: string | null;
  loading: boolean;
};

type ModalState =
  | { mode: "create"; month: string; draft?: InvestmentDraftDto }
  | { mode: "edit"; investment: InvestmentSummaryDto; draft?: InvestmentDraftDto }
  | { mode: "rates" }
  | null;

export function InvestmentsScreen({
  refreshToken = 0,
  enabled = true,
}: InvestmentsScreenProps) {
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [mutationToken, setMutationToken] = useState(0);
  const [modal, setModal] = useState<ModalState>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [clearMessage, setClearMessage] = useState<string | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InvestmentSummaryDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [request, setRequest] = useState<RequestState>({
    year: selectedYear,
    refreshToken,
    summary: null,
    error: null,
    loading: true,
  });

  const normalizedSelectedYear = normalizeYear(selectedYear);
  const invalidYear = enabled && normalizedSelectedYear === null;

  useEffect(() => {
    if (!enabled || !normalizedSelectedYear) {
      return;
    }

    let current = true;
    getAnnualSummary(normalizedSelectedYear)
      .then((value) => {
        if (current) {
          setRequest({
            year: normalizedSelectedYear,
            refreshToken,
            summary: value,
            error: null,
            loading: false,
          });
        }
      })
      .catch((reason: unknown) => {
        if (current) {
          setRequest({
            year: normalizedSelectedYear,
            refreshToken,
            summary: null,
            error: errorMessage(reason, "No se pudo cargar el ejercicio anual."),
            loading: false,
          });
        }
      });

    return () => {
      current = false;
    };
  }, [normalizedSelectedYear, refreshToken, enabled, mutationToken]);

  const visibleRequest = !enabled
    ? {
        year: selectedYear,
        summary: null,
        error: null,
        loading: false,
      }
    : invalidYear
      ? {
          year: selectedYear,
          summary: null,
          error: "El año debe tener el formato YYYY.",
          loading: false,
        }
      : request.year === selectedYear && request.refreshToken === refreshToken
        ? request
        : {
            year: selectedYear,
            summary: null,
            error: null,
            loading: true,
          };

  const yearOptions = buildYearOptions(selectedYear);

  async function handleExport(): Promise<void> {
    if (!normalizedSelectedYear || exporting || clearing) {
      return;
    }

    setExporting(true);
    setExportMessage(null);
    setExportError(null);
    setClearMessage(null);
    setClearError(null);

    try {
      const result = await exportAnnualSummary(normalizedSelectedYear);
      if (result.outcome === "cancelled") {
        setExportMessage("Exportación cancelada.");
      } else {
        setExportMessage(`PDF exportado: ${result.path}`);
      }
    } catch (reason: unknown) {
      setExportError(errorMessage(reason, "No se pudo exportar el ejercicio anual."));
    } finally {
      setExporting(false);
    }
  }

  async function handleClear(): Promise<void> {
    if (!normalizedSelectedYear || clearing || exporting) {
      return;
    }

    const confirmed = window.confirm(
      `Se eliminarán definitivamente todas las inversiones del ejercicio ${normalizedSelectedYear}. Esta acción no se puede deshacer. ¿Querés continuar?`,
    );
    if (!confirmed) {
      return;
    }

    setClearing(true);
    setClearMessage(null);
    setClearError(null);
    setExportMessage(null);
    setExportError(null);

    try {
      const deleted = await clearAnnualInvestments(normalizedSelectedYear);
      setClearMessage(
        deleted === 0
          ? `No había inversiones para eliminar en el ejercicio ${normalizedSelectedYear}.`
          : `Se eliminaron ${deleted} inversiones del ejercicio ${normalizedSelectedYear}.`,
      );
      setMutationToken((value) => value + 1);
    } catch (reason: unknown) {
      setClearError(errorMessage(reason, "No se pudo limpiar el ejercicio anual."));
    } finally {
      setClearing(false);
    }
  }

  async function handleDelete(target: InvestmentSummaryDto): Promise<void> {
    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteInvestment(target.record.id);
      setDeleteTarget(null);
      setMutationToken((value) => value + 1);
    } catch (reason: unknown) {
      setDeleteError(errorMessage(reason, "No se pudo eliminar la caución."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section
      className="investments-screen"
      aria-labelledby="investments-title"
      aria-busy={visibleRequest.loading}
    >
      <div className="screen-title">
        <h1 id="investments-title">Cauciones bursátiles</h1>
        <p>Colocaciones de corto plazo, tasas y rendimiento neto.</p>
      </div>

      {!visibleRequest.error && visibleRequest.summary ? (
        <InvestmentHighlights summary={visibleRequest.summary} />
      ) : null}

      {exportMessage ? <p role="status">{exportMessage}</p> : null}
      {exportError ? <p role="alert">{exportError}</p> : null}
      {clearMessage ? <p role="status">{clearMessage}</p> : null}
      {clearError ? <p role="alert">{clearError}</p> : null}

      {visibleRequest.error ? (
        <p role="alert">
          No se pudo cargar el ejercicio anual: {visibleRequest.error}
        </p>
      ) : null}

      <div className="table-card">
      <div className="table-card__header">
        <label className="investments-screen__year">
          <span>Ejercicio</span>
          <select
            aria-label="Ejercicio"
            value={selectedYear}
            onChange={(event) => setSelectedYear(event.target.value)}
          >
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
        <div className="investments-screen__actions" aria-label="Acciones del ejercicio">
          <button
            type="button"
            className="button button--secondary button--compact"
            onClick={() => setModal({ mode: "rates" })}
          >
            Tarifas
          </button>
          <button
            type="button"
            className="button button--secondary button--compact"
            onClick={() => void handleExport()}
            disabled={exporting || clearing || visibleRequest.loading || Boolean(visibleRequest.error) || invalidYear}
          >
            {exporting ? "Exportando..." : "Exportar PDF"}
          </button>
          <button
            type="button"
            className="button button--secondary button--compact"
            onClick={() => void handleClear()}
            disabled={clearing || exporting || visibleRequest.loading || Boolean(visibleRequest.error) || invalidYear}
          >
            {clearing ? "Limpiando..." : "Limpiar ejercicio"}
          </button>
        </div>
      </div>

      {!visibleRequest.error ? (
        <InvestmentsTable
          months={visibleRequest.summary?.months ?? []}
          loading={visibleRequest.loading}
          error={null}
          onAdd={(month) => setModal({ mode: "create", month })}
          onEdit={(investment) => setModal({ mode: "edit", investment })}
          onDelete={(investment) => {
            setDeleteError(null);
            setDeleteTarget(investment);
          }}
        />
      ) : null}
      </div>

      {IS_WEB ? null : (
      <RepoActivities
        enabled={enabled}
        refreshToken={refreshToken}
        onImport={(draft) => {
          const month = visibleRequest.summary?.months.find((candidate) => candidate.month === draft.month);
          const existing = month?.investments.length === 1 ? month.investments[0] : undefined;
          setModal(existing ? { mode: "edit", investment: existing, draft } : { mode: "create", month: draft.month, draft });
        }}
      />
      )}

      {modal?.mode === "create" ? (
        <InvestmentFormModal
          fixedMonth={modal.month}
          draft={modal.draft}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setMutationToken((token) => token + 1);
          }}
        />
      ) : null}

      {modal?.mode === "rates" ? (
        <FeeRatesModal
          onClose={() => setModal(null)}
          onSaved={() => setModal(null)}
        />
      ) : null}

      {modal?.mode === "edit" ? (
        <InvestmentFormModal
          initialInvestment={modal.investment.record}
          draft={modal.draft}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setMutationToken((token) => token + 1);
          }}
        />
      ) : null}

      {deleteTarget ? (
        <DeleteConfirmationModal
          title="Eliminar caución"
          message={deleteMessage(deleteTarget)}
          error={deleteError}
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void handleDelete(deleteTarget)}
        />
      ) : null}
    </section>
  );
}
