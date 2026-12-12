import { useEffect, useState } from "react";

import {
  type DebitCardDto,
  deleteMovement,
  getMovementsMonth,
  listDebitCards,
  type MovementDto,
  type MovementMonthDto,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { DeleteConfirmationModal } from "../../shared/DeleteConfirmationModal";
import { Icon } from "../../shared/Icon";
import { formatExactMoney, formatMoney, formatSignedMoney } from "../../shared/moneyDisplay";
import { StatCard } from "../../shared/StatCard";
import { currentMonthCode, formatMonthLabel } from "../investments/formatInvestmentDisplay";
import { cardLabel, formatMovementAmount, movementTitle } from "./formatMovement";
import { MovementFormModal } from "./MovementFormModal";
import { MovementList } from "./MovementList";

type Modal =
  | { kind: "form"; movement?: MovementDto }
  | { kind: "delete"; movement: MovementDto; busy: boolean; error: string | null }
  | null;

function toneOf(minor: string): "success" | "error" | undefined {
  if (minor.startsWith("-")) {
    return "error";
  }
  return /^0*[1-9]/.test(minor) ? "success" : undefined;
}

/** Ingresos y gastos extra del mes (D-052). */
export function MovementsScreen({ refreshToken = 0 }: { refreshToken?: number }) {
  const [month, setMonth] = useState(currentMonthCode);
  const [data, setData] = useState<MovementMonthDto | null>(null);
  const [cards, setCards] = useState<DebitCardDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [reload, setReload] = useState(0);
  /** Solo en memoria: se pierde al cerrar la app (D-054). */
  const [hidden, setHidden] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([getMovementsMonth(month, hidden), listDebitCards()])
      .then(([monthData, cardList]) => {
        if (active) {
          setData(monthData);
          setCards(cardList);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(toCommandError(reason).message);
        }
      });
    return () => {
      active = false;
    };
  }, [month, hidden, reload, refreshToken]);

  function toggleHidden(movement: MovementDto) {
    setHidden((current) =>
      current.includes(movement.id) ? current.filter((id) => id !== movement.id) : [...current, movement.id],
    );
  }

  async function confirmDelete(movement: MovementDto) {
    setModal({ kind: "delete", movement, busy: true, error: null });
    try {
      await deleteMovement(movement.id);
      setModal(null);
      setHidden((current) => current.filter((id) => id !== movement.id));
      setReload((value) => value + 1);
    } catch (reason: unknown) {
      setModal({ kind: "delete", movement, busy: false, error: toCommandError(reason).message });
    }
  }

  const shown = data?.month === month ? data : null;
  const hiddenCount = shown ? shown.movements.filter((movement) => hidden.includes(movement.id)).length : 0;

  return (
    <section className="movements-screen" aria-labelledby="movements-title" aria-busy={!error && !shown ? "true" : undefined}>
      <div className="services-screen__header">
        <div className="screen-title">
          <h1 id="movements-title">Movimientos</h1>
          <p>Ingresos y gastos extra, y cómo terminó cada mes.</p>
        </div>
        <button type="button" className="button button--primary" onClick={() => setModal({ kind: "form" })}>
          Nuevo movimiento
        </button>
      </div>

      {error ? (
        <p className="feedback feedback--error" role="alert">
          No se pudieron cargar los movimientos: {error}
        </p>
      ) : null}

      {shown ? (
        <dl className="stat-cards">
          <StatCard
            label="Ingresos extra"
            value={formatMoney(shown.totals.ars.income)}
            detail={`En dólares: ${formatMoney(shown.totals.usd.income)}`}
            dot="success"
          />
          <StatCard
            label="Gastos extra"
            value={formatMoney(shown.totals.ars.expense)}
            detail={`En dólares: ${formatMoney(shown.totals.usd.expense)}`}
            dot="error"
          />
          <StatCard
            label="Resultado del mes"
            value={formatSignedMoney(shown.result.total)}
            tone={toneOf(shown.result.total.roundedMinor)}
            detail={`Cauciones ${formatSignedMoney(shown.result.investments)} · Mi parte de servicios ${formatExactMoney(shown.result.services)} · Solo pesos`}
            dot="lime"
          />
        </dl>
      ) : null}

      <div className="table-card">
        <div className="table-card__header">
          <label className="investments-screen__year movements-screen__month">
            <span>Mes</span>
            <input type="month" aria-label="Mes" value={month} required onChange={(event) => event.target.value && setMonth(event.target.value)} />
          </label>
        </div>

        {hiddenCount > 0 ? (
          <p className="movements-screen__hidden" role="status">
            <Icon name="eyeOff" />
            <span>
              {hiddenCount === 1 ? "1 movimiento oculto" : `${hiddenCount} movimientos ocultos`}: el resumen es una simulación.
            </span>
            <button type="button" className="button button--secondary button--compact" onClick={() => setHidden([])}>
              Mostrar todos
            </button>
          </p>
        ) : null}

        {shown && shown.movements.length === 0 ? (
          <p className="movements-screen__empty">No hay movimientos en {formatMonthLabel(month).toLowerCase()}.</p>
        ) : null}

        {shown && shown.movements.length > 0 ? (
          <MovementList
            movements={shown.movements}
            cards={cards}
            onEdit={(movement) => setModal({ kind: "form", movement })}
            onDelete={(movement) => setModal({ kind: "delete", movement, busy: false, error: null })}
            hiddenIds={hidden}
            onToggleHidden={toggleHidden}
          />
        ) : null}
      </div>

      {shown && shown.cards.length > 0 ? (
        <section className="table-card movements-by-card" aria-labelledby="movements-by-card-title">
          <h2 id="movements-by-card-title">Por tarjeta</h2>
          <ul>
            {shown.cards.map(({ cardId, flows }) => {
              const card = cards.find((candidate) => candidate.id === cardId);
              const usd = flows.usd.income.minorUnits !== "0" || flows.usd.expense.minorUnits !== "0";
              return (
                <li key={cardId}>
                  <strong>{card ? cardLabel(card) : "Tarjeta"}</strong>
                  <span>
                    Entró <span data-kind="income">{formatMoney(flows.ars.income)}</span> · Salió{" "}
                    <span data-kind="expense">{formatMoney(flows.ars.expense)}</span>
                    {usd ? ` · En dólares: entró ${formatMoney(flows.usd.income)}, salió ${formatMoney(flows.usd.expense)}` : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {modal?.kind === "form" ? (
        <MovementFormModal
          movement={modal.movement}
          cards={cards}
          categories={data?.categories ?? []}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setReload((value) => value + 1);
          }}
        />
      ) : null}

      {modal?.kind === "delete" ? (
        <DeleteConfirmationModal
          title="Eliminar movimiento"
          message={`Se eliminará "${movementTitle(modal.movement)}" por ${formatMovementAmount(modal.movement)}. Esta acción no se puede deshacer.`}
          error={modal.error}
          busy={modal.busy}
          onCancel={() => setModal(null)}
          onConfirm={() => void confirmDelete(modal.movement)}
        />
      ) : null}
    </section>
  );
}
