import { useEffect, useRef, useState } from "react";

import { deleteDebitCard, type DebitCardDto, listDebitCards } from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { DeleteConfirmationModal } from "../../shared/DeleteConfirmationModal";
import { Icon } from "../../shared/Icon";
import { DebitCardFormModal } from "./DebitCardFormModal";

const NETWORK_LABEL = { visa: "VISA", mastercard: "Mastercard" } as const;

function CopyRow({ label, value }: { label: string; value: string | null }) {
  const [copied, setCopied] = useState<boolean | null>(null);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="debit-card__row">
      <dt>{label}</dt>
      <dd>
        <span>{value ?? "—"}</span>
        {value ? (
          <button
            type="button"
            className="icon-button"
            aria-label={`Copiar ${label}`}
            title={copied ? "Copiado" : `Copiar ${label}`}
            onClick={() => void copy(value)}
            onBlur={() => setCopied(null)}
          >
            <Icon name={copied ? "check" : "copy"} />
          </button>
        ) : null}
        {copied === false ? (
          <span className="feedback feedback--error" role="alert">
            No se pudo copiar
          </span>
        ) : null}
      </dd>
    </div>
  );
}

function DebitCardItem({
  card,
  onEdit,
  onDelete,
}: {
  card: DebitCardDto;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const name = `${card.issuer} terminada en ${card.lastFour}`;
  return (
    <li className="debit-card" aria-label={name}>
      <div className="debit-card__face" data-card-color={card.color}>
        <div className="debit-card__top">
          <strong>{card.issuer}</strong>
          <span>
            {card.expired ? <span className="debit-card__expired">Vencida · </span> : null}
            Vence {card.expiry}
          </span>
        </div>
        <span className="debit-card__number" aria-label={`Número terminado en ${card.lastFour}`}>
          •••• •••• •••• {card.lastFour}
        </span>
        <span className="debit-card__network">{NETWORK_LABEL[card.network]}</span>
      </div>

      <div className="debit-card__details">
        <dl>
          <CopyRow label="Alias" value={card.alias} />
          <CopyRow label="CBU/CVU" value={card.cbu} />
        </dl>
        <div className="debit-card__actions">
          <button type="button" className="icon-button" aria-label={`Editar ${name}`} title="Editar" onClick={onEdit}>
            <Icon name="edit" />
          </button>
          <button
            type="button"
            className="icon-button icon-button--danger"
            aria-label={`Eliminar ${name}`}
            title="Eliminar"
            onClick={onDelete}
          >
            <Icon name="trash" />
          </button>
        </div>
      </div>
    </li>
  );
}

type Modal =
  | { kind: "form"; card?: DebitCardDto }
  | { kind: "delete"; card: DebitCardDto; busy: boolean; error: string | null }
  | null;

/** Tarjetas de débito en Inicio (D-051). Del número se guardan solo los últimos 4. */
export function DebitCards({ onChange }: { onChange?: () => void } = {}) {
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [cards, setCards] = useState<DebitCardDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    listDebitCards()
      .then((value) => {
        if (active) {
          setCards(value);
          setLoadError(null);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setLoadError(toCommandError(reason).message);
        }
      });
    return () => {
      active = false;
    };
  }, [reload]);

  function scroll(forward: boolean) {
    const scroller = scrollerRef.current;
    const step = scroller?.firstElementChild?.clientWidth ?? 0;
    scroller?.scrollBy({ left: forward ? step : -step, behavior: "smooth" });
  }

  async function confirmDelete(card: DebitCardDto) {
    setModal({ kind: "delete", card, busy: true, error: null });
    try {
      await deleteDebitCard(card.id);
      setModal(null);
      setReload((value) => value + 1);
      onChange?.();
    } catch (reason: unknown) {
      setModal({ kind: "delete", card, busy: false, error: toCommandError(reason).message });
    }
  }

  const count = cards?.length ?? 0;

  return (
    <section className="debit-cards" aria-labelledby="debit-cards-title">
      <div className="debit-cards__header">
        <h2 id="debit-cards-title">Tarjetas de débito</h2>
        {count > 1 ? (
          <div className="debit-cards__nav">
            <button type="button" className="icon-button" aria-label="Ver tarjetas anteriores" onClick={() => scroll(false)}>
              <Icon name="chevronLeft" />
            </button>
            <button type="button" className="icon-button" aria-label="Ver más tarjetas" onClick={() => scroll(true)}>
              <Icon name="chevronRight" />
            </button>
          </div>
        ) : null}
        <button
          type="button"
          className="button button--secondary button--compact debit-cards__add"
          onClick={() => setModal({ kind: "form" })}
        >
          <Icon name="plus" />
          Agregar tarjeta
        </button>
      </div>

      {loadError ? (
        <p className="feedback feedback--error" role="alert">
          No se pudieron cargar las tarjetas: {loadError}
        </p>
      ) : null}

      {cards && count === 0 ? (
        <p className="debit-cards__empty">Todavía no cargaste tarjetas.</p>
      ) : null}

      {count > 0 ? (
        <ul className="debit-cards__list" ref={scrollerRef} aria-label={`${count} tarjetas`}>
          {cards?.map((card) => (
            <DebitCardItem
              key={card.id}
              card={card}
              onEdit={() => setModal({ kind: "form", card })}
              onDelete={() => setModal({ kind: "delete", card, busy: false, error: null })}
            />
          ))}
        </ul>
      ) : null}

      {modal?.kind === "form" ? (
        <DebitCardFormModal
          card={modal.card}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setReload((value) => value + 1);
            onChange?.();
          }}
        />
      ) : null}

      {modal?.kind === "delete" ? (
        <DeleteConfirmationModal
          title="Eliminar tarjeta"
          message={`Se eliminará la tarjeta de ${modal.card.issuer} terminada en ${modal.card.lastFour}. Esta acción no se puede deshacer.`}
          error={modal.error}
          busy={modal.busy}
          onCancel={() => setModal(null)}
          onConfirm={() => void confirmDelete(modal.card)}
        />
      ) : null}
    </section>
  );
}
