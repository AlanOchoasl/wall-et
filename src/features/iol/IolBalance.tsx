import { useEffect, useState } from "react";

import { type IolBalancesDto, iolBalances, iolDisconnect, iolStatus } from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { Icon } from "../../shared/Icon";
import { formatExactMoney } from "../../shared/moneyDisplay";
import { IolConnectModal } from "./IolConnectModal";

type State =
  | { kind: "loading" }
  | { kind: "disconnected"; error: string | null }
  | { kind: "connected"; balances: IolBalancesDto | null; error: string | null; updatedAt: string | null };

function timeLabel(): string {
  return new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
}

/** Saldo disponible de InvertirOnline en Inicio (D-055). */
export function IolBalance({ refreshToken }: { refreshToken: number }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [reload, setReload] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    iolStatus()
      .then((status) => {
        if (!status.connected && !status.remembered) {
          return null;
        }
        return iolBalances();
      })
      .then((balances) => {
        if (active) {
          setState(
            balances
              ? { kind: "connected", balances, error: null, updatedAt: timeLabel() }
              : { kind: "disconnected", error: null },
          );
        }
      })
      .catch((reason: unknown) => {
        if (!active) {
          return;
        }
        const error = toCommandError(reason);
        setState(
          error.code === "iol_network" || error.code === "iol_error"
            ? { kind: "connected", balances: null, error: error.message, updatedAt: null }
            : { kind: "disconnected", error: error.code === "iol_not_connected" ? null : error.message },
        );
      })
      .finally(() => {
        if (active) {
          setBusy(false);
        }
      });
    return () => {
      active = false;
    };
  }, [refreshToken, reload]);

  async function disconnect() {
    setBusy(true);
    try {
      await iolDisconnect();
      setState({ kind: "disconnected", error: null });
    } catch (reason: unknown) {
      setState({ kind: "disconnected", error: toCommandError(reason).message });
    } finally {
      setBusy(false);
    }
  }

  function refresh() {
    setBusy(true);
    setReload((value) => value + 1);
  }

  return (
    <section className="iol-panel" aria-labelledby="iol-panel-title" aria-busy={state.kind === "loading" || busy}>
      <div className="iol-panel__heading">
        <h2 id="iol-panel-title">InvertirOnline</h2>
        <span>Saldo disponible hoy · solo lectura</span>
      </div>

      {state.kind === "loading" ? <p className="iol-panel__text">Cargando…</p> : null}

      {state.kind === "disconnected" ? (
        <>
          <p className="iol-panel__text">
            {state.error ? (
              <span className="feedback feedback--error" role="alert">
                {state.error}
              </span>
            ) : (
              "Conectá tu cuenta para ver tu saldo disponible."
            )}
          </p>
          <button type="button" className="button button--secondary button--compact" onClick={() => setConnecting(true)}>
            Conectar
          </button>
        </>
      ) : null}

      {state.kind === "connected" ? (
        <>
          {state.balances ? (
            <dl className="iol-panel__amounts">
              <div>
                <dt>Pesos</dt>
                <dd>{state.balances.ars ? formatExactMoney(state.balances.ars.available) : "—"}</dd>
              </div>
              <div>
                <dt>Dólares</dt>
                <dd>{state.balances.usd ? formatExactMoney(state.balances.usd.available) : "—"}</dd>
              </div>
            </dl>
          ) : null}
          <p className="iol-panel__text">
            {state.error ? (
              <span className="feedback feedback--error" role="alert">
                {state.error}
              </span>
            ) : (
              `Actualizado a las ${state.updatedAt ?? "—"}`
            )}
          </p>
          <div className="iol-panel__actions">
            <button type="button" className="icon-button" aria-label="Actualizar saldo" title="Actualizar" onClick={refresh} disabled={busy}>
              <Icon name="refresh" />
            </button>
            <button type="button" className="button button--secondary button--compact" onClick={() => void disconnect()} disabled={busy}>
              Desconectar
            </button>
          </div>
        </>
      ) : null}

      {connecting ? (
        <IolConnectModal
          onClose={() => setConnecting(false)}
          onConnected={() => {
            setConnecting(false);
            refresh();
          }}
        />
      ) : null}
    </section>
  );
}
