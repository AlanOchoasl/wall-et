import { useEffect, useState } from "react";

import {
  type IolPortfolioDto,
  type IolPortfolioGroupDto,
  type IolPositionDto,
  type IolValuation,
  iolPortfolio,
  iolStatus,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { Icon } from "../../shared/Icon";
import { formatExactMoney } from "../../shared/moneyDisplay";
import { IolBadge } from "./IolBadge";

type State =
  | { kind: "loading" }
  | { kind: "off" }
  | { kind: "error"; message: string }
  | { kind: "ready"; portfolio: IolPortfolioDto };

const VALUATIONS: { id: IolValuation; label: string }[] = [
  { id: "ARS", label: "Pesos" },
  { id: "MEP", label: "Dólar MEP" },
];

function formatDay(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date;
  }
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

function trendClass(trend: IolPositionDto["trend"]): string {
  if (trend === "gain") {
    return "portfolio__value--positive";
  }
  return trend === "loss" ? "portfolio__value--negative" : "";
}

/** Anillo con la distribución por instrumento, con arcos calculados en el backend (D-058). */
function PortfolioDonut({ portfolio }: { portfolio: IolPortfolioDto }) {
  const [active, setActive] = useState<string | null>(null);
  const groups = portfolio.groups;
  const focused = groups.find((group) => group.label === active) ?? null;
  const description = groups.map((group) => `${group.label} ${group.weightPercent} %`).join(", ");

  return (
    <section className="table-card portfolio-chart" aria-labelledby="portfolio-chart-title">
      <div className="table-card__header">
        <h2 id="portfolio-chart-title" className="repo-activities__title">
          Distribución de tu cartera <IolBadge />
        </h2>
      </div>
      <div className="portfolio-chart__body">
        <div className="portfolio-chart__ring">
          <svg viewBox="0 0 120 120" role="img" aria-label={`Distribución de tu cartera: ${description}`}>
            <g transform="rotate(-90 60 60)">
              <circle className="portfolio-chart__track" cx="60" cy="60" r="46" pathLength={100} />
              {groups.map((group) => (
                <circle
                  key={group.label}
                  className="portfolio-chart__arc"
                  data-color={String(group.color)}
                  data-active={active === group.label ? "true" : undefined}
                  cx="60"
                  cy="60"
                  r="46"
                  pathLength={100}
                  strokeDasharray={`${group.arcLength} 100`}
                  strokeDashoffset={`-${group.arcStart}`}
                  onMouseEnter={() => setActive(group.label)}
                  onMouseLeave={() => setActive(null)}
                >
                  <title>{`${group.label}: ${group.weightPercent} %`}</title>
                </circle>
              ))}
            </g>
          </svg>
          <div className="portfolio-chart__center" aria-hidden="true">
            <span>{focused ? focused.label : "Total tenencias"}</span>
            <strong>{focused ? `${focused.weightPercent} %` : formatExactMoney(portfolio.total)}</strong>
          </div>
        </div>
        <ul className="portfolio-chart__legend" aria-label="Instrumentos de tu cartera">
          {groups.map((group) => (
            <li
              key={group.label}
              data-color={String(group.color)}
              data-active={active === group.label ? "true" : undefined}
              onMouseEnter={() => setActive(group.label)}
              onMouseLeave={() => setActive(null)}
            >
              <span className="portfolio-chart__swatch" aria-hidden="true" />
              <span className="portfolio-chart__label">{group.label}</span>
              <span className="portfolio-chart__count">
                {group.positions.length === 1 ? "1 activo" : `${group.positions.length} activos`}
              </span>
              <strong>{group.weightPercent} %</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function PositionRow({ position }: { position: IolPositionDto }) {
  return (
    <tr>
      <th scope="row">
        <span className="portfolio__symbol">{position.symbol}</span>
        <span className="portfolio__name">{position.name}</span>
      </th>
      <td>{position.kind || "—"}</td>
      <td className="investments-table__number">{position.quantity ?? "—"}</td>
      <td className="investments-table__number">{position.price ? formatExactMoney(position.price) : "—"}</td>
      <td className="investments-table__number">{position.averageCost ? formatExactMoney(position.averageCost) : "—"}</td>
      <td className={`investments-table__number ${trendClass(position.trend)}`}>
        {position.profitLoss ? formatExactMoney(position.profitLoss) : "—"}
        {position.profitLossPercent ? <small> ({position.profitLossPercent} %)</small> : null}
      </td>
      <td className="investments-table__number">{position.weightPercent ? `${position.weightPercent} %` : "—"}</td>
    </tr>
  );
}

function GroupRows({ group }: { group: IolPortfolioGroupDto }) {
  return (
    <tbody className="portfolio__group" data-color={String(group.color)}>
      <tr className="portfolio__group-row">
        <th scope="rowgroup" colSpan={7}>
          <span className="portfolio-chart__swatch" aria-hidden="true" />
          {group.label} <span className="portfolio__group-weight">{group.weightPercent} %</span>
        </th>
      </tr>
      {group.positions.map((position) => (
        <PositionRow key={position.symbol} position={position} />
      ))}
    </tbody>
  );
}

/** Cartera de InvertirOnline, en pesos o en dólares MEP (D-056). */
export function PortfolioScreen({ refreshToken }: { refreshToken: number }) {
  const [valuation, setValuation] = useState<IolValuation>("ARS");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (refreshToken === 0) {
      return;
    }
    let active = true;
    iolStatus()
      .then((status) => (status.connected || status.remembered ? iolPortfolio(valuation) : null))
      .then((portfolio) => {
        if (active) {
          setState(portfolio ? { kind: "ready", portfolio } : { kind: "off" });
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
  }, [refreshToken, valuation, reload]);

  return (
    <section className="portfolio" aria-labelledby="portfolio-title">
      <header className="portfolio__header">
        <div className="screen-title">
          <h1 id="portfolio-title">Cartera InvertirOnline</h1>
          <p>Tus posiciones en IOL, valuadas por IOL. Solo lectura: no es una recomendación.</p>
        </div>
        <div className="portfolio__controls">
          <div className="segmented" role="group" aria-label="Valuar en">
            {VALUATIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className="segmented__option"
                aria-pressed={valuation === option.id}
                onClick={() => {
                  if (option.id !== valuation) {
                    setState({ kind: "loading" });
                    setValuation(option.id);
                  }
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Actualizar cartera"
            title="Actualizar"
            onClick={() => {
              setState({ kind: "loading" });
              setReload((value) => value + 1);
            }}
            disabled={state.kind === "loading"}
          >
            <Icon name="refresh" />
          </button>
        </div>
      </header>

      {state.kind === "loading" ? <p className="portfolio__note">Cargando cartera…</p> : null}
      {state.kind === "off" ? (
        <p className="portfolio__note">Conectá InvertirOnline en Inicio para ver tu cartera.</p>
      ) : null}
      {state.kind === "error" ? (
        <p className="portfolio__note" role="alert">
          {state.message}
        </p>
      ) : null}

      {state.kind === "ready" ? (
        <>
          <div className="portfolio__summary">
            <div className="portfolio__total">
              <span>
                Valor total {state.portfolio.valuation === "MEP" ? "en dólar MEP" : "en pesos"} <IolBadge />
              </span>
              <strong>{formatExactMoney(state.portfolio.total)}</strong>
            </div>
            <div className="portfolio__mep">
              <span>Dólar MEP</span>
              <strong>{state.portfolio.mepRate ? formatExactMoney(state.portfolio.mepRate) : "—"}</strong>
              {state.portfolio.mepDate ? <small>Cotización del {formatDay(state.portfolio.mepDate)} según IOL</small> : null}
              {state.portfolio.mepImplied ? <small>Implícita en la valuación de tu cartera según IOL</small> : null}
            </div>
          </div>

          {state.portfolio.groups.length > 0 ? <PortfolioDonut portfolio={state.portfolio} /> : null}

          {state.portfolio.groups.length === 0 ? (
            <p className="portfolio__note">No tenés posiciones en tu cuenta.</p>
          ) : (
            <div className="table-card">
            <div className="investments-table-scroll">
              <table className="investments-table portfolio__table" aria-label="Posiciones de tu cartera en InvertirOnline">
                <thead>
                  <tr>
                    <th scope="col">Activo</th>
                    <th scope="col">Tipo</th>
                    <th scope="col" className="investments-table__number">Cantidad</th>
                    <th scope="col" className="investments-table__number">Precio actual</th>
                    <th scope="col" className="investments-table__number">Costo promedio</th>
                    <th scope="col" className="investments-table__number">Ganancia / pérdida</th>
                    <th scope="col" className="investments-table__number">Peso</th>
                  </tr>
                </thead>
                {state.portfolio.groups.map((group) => (
                  <GroupRows key={group.label} group={group} />
                ))}
              </table>
            </div>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
