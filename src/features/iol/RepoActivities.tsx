import { useEffect, useId, useState } from "react";

import { type ExactMoneyDto, type IolRepoActivityDto, iolRepoActivities, iolStatus } from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { formatExactMoney } from "../../shared/moneyDisplay";
import { IolBadge } from "./IolBadge";

type State =
  | { kind: "loading" }
  | { kind: "off" }
  | { kind: "error"; message: string }
  | { kind: "ready"; activities: IolRepoActivityDto[] };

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

/** Tus operaciones de caución en IOL, tal como las informa IOL (D-056). */
export function RepoActivities({ enabled, refreshToken = 0 }: { enabled: boolean; refreshToken?: number }) {
  const id = useId();
  const [month, setMonth] = useState(currentMonth);
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!enabled || !/^\d{4}-\d{2}$/.test(month)) {
      return;
    }
    let active = true;
    iolStatus()
      .then((status) => (status.connected || status.remembered ? iolRepoActivities(month) : null))
      .then((activities) => {
        if (active) {
          setState(activities ? { kind: "ready", activities } : { kind: "off" });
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
        Colocaciones y liquidaciones registradas en tu cuenta, con los costos que informa IOL. Son datos de IOL: no se
        suman a tus cauciones cargadas.
      </p>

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
