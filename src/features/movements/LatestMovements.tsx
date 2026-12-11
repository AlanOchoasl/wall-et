import { useEffect, useId, useState } from "react";

import { type DebitCardDto, getMovementsMonth, listDebitCards, type MovementDto } from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { currentMonthCode } from "../investments/formatInvestmentDisplay";
import { cardLabel } from "./formatMovement";
import { MovementList } from "./MovementList";

const LIMIT = 6;

type Props = {
  refreshToken: number;
  /** Cambia al agregar, editar o eliminar una tarjeta. */
  cardsVersion?: number;
  onViewAll: () => void;
};

/** Últimos movimientos del mes actual en Inicio (D-052). */
export function LatestMovements({ refreshToken, cardsVersion = 0, onViewAll }: Props) {
  const id = useId();
  const [movements, setMovements] = useState<MovementDto[] | null>(null);
  const [cards, setCards] = useState<DebitCardDto[]>([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getMovementsMonth(currentMonthCode()), listDebitCards()])
      .then(([month, cardList]) => {
        if (active) {
          setMovements(month.movements);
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
  }, [refreshToken, cardsVersion]);

  const visible = (movements ?? [])
    // Los movimientos en efectivo no tienen tarjeta: el filtro los representa con "".
    .filter((movement) => filter === "all" || (movement.cardId ?? "") === filter)
    .slice(0, LIMIT);

  return (
    <section className="latest-movements" aria-labelledby={`${id}-title`}>
      <div className="debit-cards__header">
        <h2 id={`${id}-title`}>Últimos movimientos</h2>
        <select className="latest-movements__filter" aria-label="Filtrar por tarjeta" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">Todas las tarjetas</option>
          <option value="">Efectivo / sin tarjeta</option>
          {cards.map((card) => (
            <option key={card.id} value={card.id}>
              {cardLabel(card)}
            </option>
          ))}
        </select>
        <button type="button" className="button button--secondary button--compact" onClick={onViewAll}>
          Ver todos
        </button>
      </div>

      {error ? (
        <p className="feedback feedback--error" role="alert">
          No se pudieron cargar los movimientos: {error}
        </p>
      ) : null}

      <div className="latest-movements__card">
        {movements && visible.length === 0 ? <p className="movements-screen__empty">Sin movimientos este mes.</p> : null}
        {visible.length > 0 ? <MovementList movements={visible} cards={cards} /> : null}
      </div>
    </section>
  );
}
