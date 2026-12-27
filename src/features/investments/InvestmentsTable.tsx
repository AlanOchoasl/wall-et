import type { AnnualMonthSummaryDto } from "../../shared/api";
import type { InvestmentSummaryDto } from "../../shared/api";
import { Icon } from "../../shared/Icon";
import { formatExactMoney, formatMoney, formatSignedMoney } from "../../shared/moneyDisplay";
import {
  currentMonthCode,
  formatCoverageOutcome,
  formatMonthName,
  formatTna,
} from "./formatInvestmentDisplay";

export type InvestmentsTableProps = {
  months: AnnualMonthSummaryDto[];
  loading?: boolean;
  error?: string | null;
  onAdd?: (month: string) => void;
  onEdit?: (investment: InvestmentSummaryDto) => void;
  onDelete?: (investment: InvestmentSummaryDto) => void;
};

const COLUMN_HEADERS = [
  "Mes",
  "Capital invertido",
  "TNA",
  "Plazo (días)",
  "Impuestos",
  "Rendimiento bruto",
  "Gastos del mes",
  "Rendimiento neto",
  "Cobertura",
] as const;

const COLUMN_COUNT = COLUMN_HEADERS.length;

export function InvestmentsTable({
  months,
  loading = false,
  error = null,
  onAdd,
  onEdit,
  onDelete,
}: InvestmentsTableProps) {
  if (error) {
    return (
      <p className="feedback feedback--error" role="alert">No se pudieron cargar las inversiones: {error}</p>
    );
  }

  if (loading) {
    return <p role="status">Cargando inversiones…</p>;
  }

  if (months.length === 0) {
    return <p className="feedback" role="status">No hay datos para el ejercicio seleccionado.</p>;
  }

  return (
    <div className="investments-table-scroll">
      <table className="investments-table" aria-label="Inversiones">
        <thead>
          <tr>
            {COLUMN_HEADERS.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {months.map((month) => {
            const monthLabel = (
              <>
                {formatMonthName(month.month)}
                {month.month === currentMonthCode() ? (
                  <span className="current-tag">Actual</span>
                ) : null}
              </>
            );
            if (month.investments.length === 0) {
              return (
                <tr key={month.month} className="investments-table__month-empty">
                  <th scope="row">{monthLabel}</th>
                  <td colSpan={COLUMN_COUNT - 2} className="investments-table__empty">Sin inversiones</td>
                  <td colSpan={2}>
                    <button
                      type="button"
                      className="button button--secondary button--compact"
                      onClick={() => onAdd?.(month.month)}
                    >
                      Agregar caución
                    </button>
                  </td>
                </tr>
              );
            }

            return month.investments.map((investment, index) => {
              const { record, derived } = investment;
              return (
              <tr key={record.id}>
                <th scope="row">{index === 0 ? monthLabel : ""}</th>
                <td data-label="Capital invertido" className="investments-table__number cell-strong">
                  {formatMoney(record.capital)}
                </td>
                <td data-label="TNA" className="investments-table__number cell-mono cell-lime">
                  {formatTna(record.tna)}
                </td>
                <td data-label="Plazo (días)" className="investments-table__number cell-mono">{record.termDays}</td>
                <td data-label="Impuestos" className="investments-table__number cell-muted">
                  {formatExactMoney(derived.costs)}
                  {record.taxes ? <span className="cell-note">(ajustada)</span> : null}
                </td>
                <td data-label="Rendimiento bruto" className="investments-table__number cell-strong">
                  {formatExactMoney(derived.grossYield)}
                </td>
                <td data-label="Gastos del mes" className="investments-table__number cell-muted">
                  {formatExactMoney(derived.monthlyExpenses)}
                </td>
                <td
                  data-label="Rendimiento neto"
                  className={`investments-table__number ${derived.netYield.roundedMinor.startsWith("-") ? "cell-error" : "cell-success"}`}
                >
                  {formatSignedMoney(derived.netYield)}
                </td>
                <td data-label="Cobertura" className="investments-table__number" data-coverage={derived.coverage.outcome}>
                  {formatCoverageOutcome(derived.coverage)}
                </td>
                <td>
                  <div className="investments-table__actions">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Editar"
                      title="Editar"
                      onClick={() => onEdit?.(investment)}
                    >
                      <Icon name="edit" />
                    </button>
                    <button
                      type="button"
                      className="icon-button icon-button--danger"
                      aria-label="Eliminar"
                      title="Eliminar"
                      onClick={() => onDelete?.(investment)}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </td>
              </tr>
              );
            });
          })}
        </tbody>
      </table>
    </div>
  );
}
