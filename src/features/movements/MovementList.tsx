import type { DebitCardDto, MovementDto } from "../../shared/api";
import { Icon } from "../../shared/Icon";
import { cardLabel, formatDayLabel, formatMovementAmount, groupByDay, movementTitle } from "./formatMovement";

type Props = {
  movements: MovementDto[];
  cards: DebitCardDto[];
  onEdit?: (movement: MovementDto) => void;
  onDelete?: (movement: MovementDto) => void;
  /** Ocultos para simular el mes (D-054). */
  hiddenIds?: string[];
  onToggleHidden?: (movement: MovementDto) => void;
};

export function MovementList({ movements, cards, onEdit, onDelete, hiddenIds = [], onToggleHidden }: Props) {
  function cardName(id: string | null) {
    const card = cards.find((candidate) => candidate.id === id);
    return card ? cardLabel(card) : "Efectivo / sin tarjeta";
  }

  return (
    <div className="movement-list">
      {groupByDay(movements).map((group) => (
        <section key={group.date} className="movement-list__day" aria-label={formatDayLabel(group.date)}>
          <h3 className="movement-list__date">{formatDayLabel(group.date)}</h3>
          <ul>
            {group.movements.map((movement) => {
              const title = movementTitle(movement);
              const hidden = hiddenIds.includes(movement.id);
              const meta = [movement.description ? movement.category : null, cardName(movement.cardId)]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={movement.id} className="movement-row" data-hidden={hidden || undefined} aria-label={`${title}: ${formatMovementAmount(movement)}`}>
                  <span className="movement-row__icon" data-kind={movement.kind} aria-hidden="true">
                    <Icon name={movement.kind} />
                  </span>
                  <span className="movement-row__main">
                    <strong>{title}</strong>
                    <span>{meta}</span>
                  </span>
                  <span className="movement-row__amount" data-kind={movement.kind}>
                    {formatMovementAmount(movement)}
                  </span>
                  {onEdit && onDelete ? (
                    <span className="movement-row__actions">
                      {onToggleHidden ? (
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`${hidden ? "Mostrar" : "Ocultar"} ${title}`}
                          aria-pressed={hidden}
                          title={hidden ? "Volver a contar en el resumen" : "Ocultar del resumen"}
                          onClick={() => onToggleHidden(movement)}
                        >
                          <Icon name={hidden ? "eyeOff" : "eye"} />
                        </button>
                      ) : null}
                      <button type="button" className="icon-button" aria-label={`Editar ${title}`} title="Editar" onClick={() => onEdit(movement)}>
                        <Icon name="edit" />
                      </button>
                      <button
                        type="button"
                        className="icon-button icon-button--danger"
                        aria-label={`Eliminar ${title}`}
                        title="Eliminar"
                        onClick={() => onDelete(movement)}
                      >
                        <Icon name="trash" />
                      </button>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
