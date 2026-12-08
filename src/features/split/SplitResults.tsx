import { useState } from "react";

import type { ExpenseSplitDto, SplitPosition } from "../../shared/api";
import {
  formatExactMoney,
  formatMinorUnits,
  formatMoney,
  formatSignedMoney,
} from "../../shared/moneyDisplay";
import { formatSplitMessage } from "./formatSplitMessage";

const POSITIONS: Record<SplitPosition, string> = {
  creditor: "a favor",
  debtor: "a pagar",
  settled: "a mano",
};
const ZERO = formatMinorUnits("0", "ARS");

export function SplitResults({ split }: { split: ExpenseSplitDto | null }) {
  // El aviso vale solo para el reparto copiado.
  const [copy, setCopy] = useState<{ split: ExpenseSplitDto; ok: boolean } | null>(null);
  const copied = copy !== null && copy.split === split ? copy.ok : null;
  const transfers = split?.transfers ?? [];

  async function handleCopy(current: ExpenseSplitDto) {
    try {
      await navigator.clipboard.writeText(formatSplitMessage(current));
      setCopy({ split: current, ok: true });
    } catch {
      setCopy({ split: current, ok: false });
    }
  }

  return (
    <div className="split-column">
      <dl className="split-totals">
        <div>
          <dt>Total</dt>
          <dd>{split ? formatMoney(split.total) : ZERO}</dd>
        </div>
        <div>
          <dt>Personas</dt>
          <dd>{split?.participants.length ?? 0}</dd>
        </div>
        <div>
          <dt>Cuota c/u</dt>
          <dd data-tone="lime">{split ? formatExactMoney(split.share) : ZERO}</dd>
        </div>
      </dl>

      <section className="split-card" aria-labelledby="split-balances">
        <h2 id="split-balances">Posición neta</h2>
        {split ? (
          <ul className="split-list">
            {split.participants.map((participant) => (
              <li key={participant.name}>
                <span className="split-list__name">{participant.name}</span>
                <span className="split-list__balance" data-position={participant.position}>
                  {formatSignedMoney(participant.balance)} · {POSITIONS[participant.position]}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="feedback">Sin saldos por ahora.</p>
        )}
      </section>

      <section className="split-card" aria-labelledby="split-transfers">
        <div className="split-card__header">
          <h2 id="split-transfers">Transferencias mínimas</h2>
          {split && transfers.length > 0 ? (
            <button
              type="button"
              className="split-copy"
              title="Copia el resumen para pegarlo en un chat"
              onClick={() => void handleCopy(split)}
            >
              Copiar WhatsApp
            </button>
          ) : null}
        </div>
        {transfers.length > 0 ? (
          <ul className="split-list">
            {transfers.map((transfer) => (
              <li key={`${transfer.from}→${transfer.to}`}>
                <span className="split-list__name">
                  {transfer.from} <span className="split-list__arrow">→</span> {transfer.to}
                </span>
                <strong className="split-list__amount">{formatMoney(transfer.amount)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="feedback">No hay transferencias pendientes.</p>
        )}
        {copied === true ? (
          <p className="feedback feedback--status" role="status">
            Resumen copiado. Pegalo en el chat.
          </p>
        ) : null}
        {copied === false ? (
          <p className="feedback feedback--error" role="alert">
            No se pudo copiar el resumen.
          </p>
        ) : null}
      </section>
    </div>
  );
}
