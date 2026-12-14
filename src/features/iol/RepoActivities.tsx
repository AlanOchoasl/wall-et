import { useEffect, useId, useState } from "react";

import {
  type ExactMoneyDto,
  type InvestmentDraftDto,
  type IolRepoActivityDto,
  type IolRepoCaucionDto,
  iolRepoActivities,
  iolRepoCauciones,
  iolStatus,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { formatExactMoney } from "../../shared/moneyDisplay";
import { IolBadge } from "./IolBadge";

type State =
  | { kind: "loading" }
  | { kind: "off" }
  | { kind: "error"; message: string }
  | { kind: "ready"; activities: IolRepoActivityDto[]; cauciones: IolRepoCaucionDto[] };

/** Mes actual en formato AAAA-MM, según la hora local. */
function currentMonth(): string {
  return new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit" }).format(new Date());
}

function formatDay(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date.slice(8, 10)}/${date.slice(5, 7)}` : date || "—";
}

function amount(value: ExactMoneyDto | null): string {
  return value ? formatExactMoney(value) : "—";
}

function monthName(month: string): string {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return month;
  }
  return new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
}

type Props = {
  enabled: boolean;
  refreshToken?: number;
  /** Abre el formulario de caución con los datos de IOL (D-057). */
  onImport?: (draft: InvestmentDraftDto) => void;
};

/** Tus cauciones y operaciones en IOL, tal como las informa IOL (D-056, D-057). */
export function RepoActivities({ enabled, refreshToken = 0, onImport }: Props) {
  const id = useId();
  const [month, setMonth] = useState(currentMonth);
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!enabled || !/^\d{4}-\d{2}$/.test(month)) {
      return;
    }
    let active = true;
    iolStatus()
      .then((status) =>
        status.connected || status.remembered
          ? Promise.all([iolRepoActivities(month), iolRepoCauciones(month)])
          : null,
      )
      .then((result) => {
        if (active) {
          setState(result ? { kind: "ready", activities: result[0], cauciones: result[1] } : { kind: "off" });
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          const error = toCommandError(reason);
          setState(error.code === "iol_not_connected" ? { kind: "off" } : { kind: "error", message: error.message });
        }
      });
    return () => {
      active = false;
    };
  }, [enabled, month, refreshToken]);

  return (
    <section className="table-card repo-activities" aria-labelledby={`${id}-title`}>
      <div className="table-card__header">
        <h2 id={`${id}-title`} className="repo-activities__title">
          Tus cauciones en InvertirOnline <IolBadge />
        </h2>
        <label className="repo-activities__month">
          <span>Mes</span>
          <input
            type="month"
            value={month}
            onChange={(event) => {
              setState({ kind: "loading" });
              setMonth(event.target.value);
            }}
          />
        </label>
      </div>
      <p className="repo-activities__note">
        Cauciones colocadas en el mes según IOL, con la TNA deducida del interés real y los costos reales. No se suman a
        tus cauciones cargadas hasta que elijas cargarlas.
      </p>

      {state.kind === "ready" && state.cauciones.length > 0 ? (
        <ul className="repo-cauciones" aria-label="Cauciones colocadas en el mes según IOL">
          {state.cauciones.map((caucion) => (
            <li key={caucion.startDate} className="repo-cauciones__item">
              <dl className="repo-cauciones__data">
                <div>
                  <dt>Colocada</dt>
                  <dd>{formatDay(caucion.startDate)}</dd>
                </div>
                <div>
                  <dt>Vence</dt>
                  <dd>{caucion.dueDate ? formatDay(caucion.dueDate) : "—"}</dd>
                </div>
                <div>
                  <dt>Capital</dt>
                  <dd>{formatExactMoney(caucion.capital)}</dd>
                </div>
                <div>
                  <dt>TNA</dt>
                  <dd>{caucion.tna ? `${caucion.tna} %` : "—"}</dd>
                </div>
                <div>
                  <dt>Plazo</dt>
                  <dd>{caucion.termDays ? `${caucion.termDays} días` : "—"}</dd>
                </div>
                <div>
                  <dt>Interés bruto</dt>
                  <dd>{amount(caucion.grossInterest)}</dd>
                </div>
                <div>
                  <dt>Costos reales</dt>
                  <dd>{amount(caucion.costs)}</dd>
                </div>
                <div>
                  <dt>Interés neto</dt>
                  <dd className="repo-cauciones__net">{amount(caucion.netInterest)}</dd>
                </div>
              </dl>
              {caucion.draft && onImport ? (
                <button
                  type="button"
                  className="button button--secondary button--compact"
                  onClick={() => caucion.draft && onImport(caucion.draft)}
                >
                  {`Cargar en ${monthName(caucion.draft.month)}`}
                </button>
              ) : (
                <span className="repo-cauciones__pending">Falta la liquidación en IOL</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      <p className="repo-activities__note">Operaciones del mes en tu cuenta:</p>

      {state.kind === "loading" ? <p className="repo-activities__note">Buscando operaciones…</p> : null}
      {state.kind === "off" ? (
        <p className="repo-activities__note">Conectá InvertirOnline en Inicio para ver tus operaciones.</p>
      ) : null}
      {state.kind === "error" ? (
        <p className="repo-activities__note" role="alert">
          {state.message}
        </p>
      ) : null}
      {state.kind === "ready" && state.activities.length === 0 ? (
        <p className="repo-activities__note">No hay operaciones de caución en este mes.</p>
      ) : null}

      {state.kind === "ready" && state.activities.length > 0 ? (
        <div className="investments-table-scroll">
          <table className="investments-table" aria-label="Operaciones de caución en InvertirOnline">
            <thead>
              <tr>
                <th scope="col">Operación</th>
                <th scope="col">Concertación</th>
                <th scope="col">Liquidación</th>
                <th scope="col">Monto neto</th>
                <th scope="col">Comisión</th>
                <th scope="col">IVA</th>
                <th scope="col">Otros</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {state.activities.map((activity) => (
                <tr key={activity.id}>
                  <th scope="row">{activity.kind}</th>
                  <td className="investments-table__number cell-mono">{formatDay(activity.tradeDate)}</td>
                  <td className="investments-table__number cell-mono">{formatDay(activity.settlementDate)}</td>
                  <td className="investments-table__number cell-strong">{amount(activity.netAmount)}</td>
                  <td className="investments-table__number cell-muted">{amount(activity.commission)}</td>
                  <td className="investments-table__number cell-muted">{amount(activity.vat)}</td>
                  <td className="investments-table__number cell-muted">{amount(activity.other)}</td>
                  <td className="investments-table__number">{activity.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
