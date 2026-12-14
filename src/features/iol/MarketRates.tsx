import { useEffect, useState } from "react";

import { type CurrencyCode, iolRepoRates, iolStatus, type RepoRateDto } from "../../shared/api";
import { toCommandError } from "../../shared/commands";

type Props = {
  currency: CurrencyCode;
  onPick: (tna: string, termDays: string) => void;
  disabled?: boolean;
};

type State =
  | { kind: "loading" }
  | { kind: "off" }
  | { kind: "error"; message: string }
  | { kind: "ready"; rates: RepoRateDto[] };

function formatDue(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date;
  }
  return new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(
    new Date(`${date.slice(0, 10)}T00:00:00Z`),
  );
}

/** TNA de mercado de hoy en InvertirOnline, para completar la caución (D-055). */
export function MarketRates({ currency, onPick, disabled = false }: Props) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    iolStatus()
      .then((status) => (status.connected || status.remembered ? iolRepoRates(currency) : null))
      .then((rates) => {
        if (active) {
          setState(rates ? { kind: "ready", rates } : { kind: "off" });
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
  }, [currency]);

  function rateButton(rate: string | null, termDays: number, who: string) {
    return rate ? (
      <button
        type="button"
        className="market-rates__rate"
        onClick={() => onPick(rate, String(termDays))}
        disabled={disabled}
        aria-label={`Usar ${rate} % a ${termDays} días (${who})`}
      >
        {rate} %
      </button>
    ) : (
      <span className="market-rates__empty">—</span>
    );
  }

  return (
    <section className="field field--wide market-rates" aria-label="TNA de mercado hoy">
      <span className="market-rates__title">TNA de mercado hoy · InvertirOnline</span>
      {state.kind === "loading" ? <p className="market-rates__note">Buscando tasas…</p> : null}
      {state.kind === "off" ? (
        <p className="market-rates__note">Conectá InvertirOnline en Inicio para ver las tasas de hoy.</p>
      ) : null}
      {state.kind === "error" ? <p className="market-rates__note">{state.message}</p> : null}
      {state.kind === "ready" && state.rates.length === 0 ? (
        <p className="market-rates__note">No hay plazos disponibles ahora.</p>
      ) : null}
      {state.kind === "ready" && state.rates.length > 0 ? (
        <table className="market-rates__table">
          <thead>
            <tr>
              <th scope="col">Plazo</th>
              <th scope="col">Vence</th>
              <th scope="col">Colocador</th>
              <th scope="col">Tomador</th>
            </tr>
          </thead>
          <tbody>
            {state.rates.map((rate) => (
              <tr key={rate.termDays}>
                <th scope="row">{rate.termDays === 1 ? "1 día" : `${rate.termDays} días`}</th>
                <td>{formatDue(rate.dueDate)}</td>
                <td>{rateButton(rate.lenderRate, rate.termDays, "colocador")}</td>
                <td>{rateButton(rate.borrowerRate, rate.termDays, "tomador")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {state.kind === "ready" && state.rates.length > 0 ? (
        <p className="market-rates__note">Tocá una tasa para usarla con su plazo. Es información de mercado, no una recomendación.</p>
      ) : null}
    </section>
  );
}
