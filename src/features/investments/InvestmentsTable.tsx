import type { AnnualMonthSummaryDto } from "../../shared/api";
import type { InvestmentSummaryDto } from "../../shared/api";
import { formatExactMoney, formatMoney } from "../../shared/moneyDisplay";
import {
  formatCoverageRoutes,
  formatFinancialRoutes,
  formatTna,
} from "./formatInvestmentDisplay";

export type InvestmentsTableProps = {
  months: AnnualMonthSummaryDto[];
  loading?: boolean;
  error?: string | null;
  onAdd?: (month: string) => void;
  onEdit?: (investment: InvestmentSummaryDto) => void;
};

const COLUMN_HEADERS = [
  "Mes",
  "Moneda",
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

function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-");
  const date = new Date(Date.UTC(Number(year), Number(monthNumber) - 1, 1));
  const label = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function InvestmentsTable({
  months,
  loading = false,
  error = null,
  onAdd,
  onEdit,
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
            const monthLabel = formatMonthLabel(month.month);
            if (month.investments.length === 0) {
              return (
                <tr key={month.month} className="investments-table__month-empty">
                  <th scope="row">{monthLabel}</th>
                  <td colSpan={COLUMN_COUNT - 1} className="investments-table__empty">Sin inversiones</td>
                  <td>
                    <button
                      type="button"
                      className="button button--secondary"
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
                <td>{record.currencyCode}</td>
                <td className="investments-table__number">
                  {formatMoney(record.capital)}
                </td>
                <td className="investments-table__number">
                  {formatTna(record.tna)}
                </td>
                <td className="investments-table__number">{record.termDays}</td>
                <td className="investments-table__number">
                  {formatMoney(record.taxes)}
                </td>
                <td className="investments-table__number">
                  {formatFinancialRoutes(derived.grossYield, formatExactMoney)}
                </td>
                <td className="investments-table__number">
                  {formatExactMoney(derived.monthlyExpenses)}
                </td>
                <td className="investments-table__number">
                  {formatFinancialRoutes(derived.netYield, formatExactMoney)}
                </td>
                <td className="investments-table__number">
                  {formatCoverageRoutes(derived.coverage)}
                </td>
                <td>
                  <div className="investments-table__actions">
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={() => onEdit?.(investment)}
                    >
                      Editar
                    </button>
                    {index === 0 ? (
                      <button
                        type="button"
                        className="button button--secondary"
                        onClick={() => onAdd?.(month.month)}
                      >
                        Agregar caución
                      </button>
                    ) : null}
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
