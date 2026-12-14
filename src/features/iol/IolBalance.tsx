import { useEffect, useState } from "react";

import {
  getIolRateAlert,
  type IolBalancesDto,
  type IolCurrencyBalanceDto,
  type IolRateAlertDto,
  iolBalances,
  iolDisconnect,
  iolStatus,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { Icon } from "../../shared/Icon";
import { formatExactMoney } from "../../shared/moneyDisplay";
import { IolBadge } from "./IolBadge";
import { IolConnectModal } from "./IolConnectModal";
import { RateAlertModal } from "./RateAlertModal";

type State =
  | { kind: "loading" }
  | { kind: "disconnected"; error: string | null }
  | { kind: "connected"; balances: IolBalancesDto | null; error: string | null; updatedAt: string | null };

function timeLabel(): string {
  return new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
}

function CurrencyBalance({ label, balance }: { label: string; balance: IolCurrencyBalanceDto | null }) {
  return (
    <div className="iol-panel__currency">
      <dt>{label}</dt>
      <dd>
        <span className="iol-panel__available">{balance ? formatExactMoney(balance.available) : "—"}</span>
        {balance ? (
          <span className="iol-panel__detail">
            {balance.committed ? <span>Comprometido {formatExactMoney(balance.committed)}</span> : null}
            {balance.total ? <span>Total {formatExactMoney(balance.total)}</span> : null}
            {balance.availableLater.map((later) => (
              <span key={later.term}>
                {later.term} {formatExactMoney(later.amount)}
              </span>
            ))}
          </span>
        ) : null}
      </dd>
    </div>
  );
}

/** Saldo de InvertirOnline en Inicio (D-055, D-056). */
export function IolBalance({ refreshToken }: { refreshToken: number }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [reload, setReload] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [editingAlert, setEditingAlert] = useState(false);
  const [alert, setAlert] = useState<IolRateAlertDto | null>(null);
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
    getIolRateAlert()
      .then((value) => {
        if (active) {
          setAlert(value);
        }
      })
      .catch(() => undefined);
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

  const alertLabel = alert?.enabled ? `Aviso de caución: TNA ${alert.threshold} % o más` : "Sin aviso de tasa";

  return (
    <section className="iol-panel" aria-labelledby="iol-panel-title" aria-busy={state.kind === "loading" || busy}>
      <div className="iol-panel__heading">
        <h2 id="iol-panel-title">
          InvertirOnline <IolBadge />
        </h2>
        <span>Saldo de tu cuenta · solo lectura</span>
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
              <CurrencyBalance label="Pesos · disponible hoy" balance={state.balances.ars} />
              <CurrencyBalance label="Dólares · disponible hoy" balance={state.balances.usd} />
            </dl>
          ) : null}
          <p className="iol-panel__text">
            {state.error ? (
              <span className="feedback feedback--error" role="alert">
                {state.error}
              </span>
            ) : (
              <>
                {`Actualizado a las ${state.updatedAt ?? "—"}`}
                <br />
                <span className="iol-panel__alert">{alertLabel}</span>
              </>
            )}
          </p>
          <div className="iol-panel__actions">
            <button
              type="button"
              className="icon-button"
              aria-label="Configurar aviso de tasa"
              title={alertLabel}
              onClick={() => setEditingAlert(true)}
            >
              <Icon name="bell" />
            </button>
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

      {editingAlert ? (
        <RateAlertModal
          onClose={() => setEditingAlert(false)}
          onSaved={(saved) => {
            setAlert(saved);
            setEditingAlert(false);
          }}
        />
      ) : null}
    </section>
  );
}
