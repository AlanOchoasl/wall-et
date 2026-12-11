import { useEffect, useId, useRef, useState } from "react";
import type { ComponentProps, FormEvent, KeyboardEvent } from "react";

import {
  createMovement,
  type CurrencyCode,
  type DebitCardDto,
  type MovementDto,
  type MovementInputDto,
  type MovementKind,
  updateMovement,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { formatMinorUnits } from "../../shared/moneyDisplay";
import { playSound } from "../../shared/sound";
import { trapFocus } from "../../shared/trapFocus";
import { cardLabel, todayCode } from "./formatMovement";

const DEFAULT_CATEGORIES = ["Comida", "Salidas", "Ropa", "Transporte", "Regalos", "Ventas", "Otros"];

type Values = {
  kind: MovementKind;
  amount: string;
  currencyCode: CurrencyCode;
  date: string;
  category: string;
  description: string;
  cardId: string;
};
type Field = keyof Values;
const FIELDS: readonly Field[] = ["kind", "amount", "currencyCode", "date", "category", "description", "cardId"];

/** "350050" → "3500,50", para editar el importe guardado. */
function toInputAmount(minorUnits: string): string {
  return formatMinorUnits(minorUnits, "ARS").replace("$", "").replaceAll(".", "");
}

type Props = {
  movement?: MovementDto;
  cards: DebitCardDto[];
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
};

export function MovementFormModal({ movement, cards, categories, onClose, onSaved }: Props) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const [values, setValues] = useState<Values>(() => ({
    kind: movement?.kind ?? "expense",
    amount: movement ? toInputAmount(movement.amount.minorUnits) : "",
    currencyCode: movement?.amount.currencyCode ?? "ARS",
    date: movement?.date ?? todayCode(),
    category: movement?.category ?? "",
    description: movement?.description ?? "",
    cardId: movement?.cardId ?? "",
  }));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const suggestions = [...new Set([...categories, ...DEFAULT_CATEGORIES])];

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    firstRef.current?.focus();
    return () => previous?.focus();
  }, []);

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setGeneralError(null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && !submitting) {
      event.preventDefault();
      onClose();
      return;
    }
    trapFocus(event, dialogRef.current);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }
    const input: MovementInputDto = {
      ...values,
      category: values.category.trim() || null,
      description: values.description.trim() || null,
      cardId: values.cardId || null,
    };
    submittingRef.current = true;
    setSubmitting(true);
    setErrors({});
    setGeneralError(null);

    try {
      if (movement) {
        await updateMovement(movement.id, input);
      } else {
        await createMovement(input);
      }
      void playSound("save");
      onSaved();
    } catch (reason: unknown) {
      const error = toCommandError(reason);
      const field = FIELDS.find((name) => name === error.field);
      if (field) {
        setErrors({ [field]: error.message });
      } else {
        setGeneralError(error.message);
      }
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function errorOf(name: Field) {
    const message = errors[name];
    return message ? (
      <p className="field__error" id={`${id}-${name}-error`} role="alert">
        {message}
      </p>
    ) : null;
  }

  function a11y(name: Field) {
    return {
      id: `${id}-${name}`,
      "aria-invalid": Boolean(errors[name]),
      "aria-describedby": errors[name] ? `${id}-${name}-error` : undefined,
      disabled: submitting,
    };
  }

  function input(name: Field, label: string, extra: ComponentProps<"input"> = {}) {
    return (
      <div className="field">
        <label htmlFor={`${id}-${name}`}>{label}</label>
        <input autoComplete="off" value={values[name]} onChange={(event) => update(name, event.target.value)} {...a11y(name)} {...extra} />
        {errorOf(name)}
      </div>
    );
  }

  return (
    <div className="modal-backdrop">
      <div
        className="service-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        ref={dialogRef}
        onKeyDown={handleKeyDown}
      >
        <h2 id={`${id}-title`}>{movement ? "Editar movimiento" : "Nuevo movimiento"}</h2>

        <form className="service-form service-form--columns" noValidate onSubmit={handleSubmit} aria-busy={submitting}>
          {generalError ? (
            <p className="form__error" role="alert">
              {generalError}
            </p>
          ) : null}

          <div className="field field--wide movement-kind" role="group" aria-label="Tipo">
            {(["expense", "income"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                className="button button--secondary button--compact"
                data-kind={kind}
                aria-pressed={values.kind === kind}
                disabled={submitting}
                onClick={() => update("kind", kind)}
              >
                {kind === "expense" ? "Gasto" : "Ingreso"}
              </button>
            ))}
            {errorOf("kind")}
          </div>

          {input("amount", "Monto", { ref: firstRef, inputMode: "decimal", placeholder: "0,00" })}

          <div className="field">
            <label htmlFor={`${id}-currencyCode`}>Moneda</label>
            <select value={values.currencyCode} onChange={(event) => update("currencyCode", event.target.value)} {...a11y("currencyCode")}>
              <option value="ARS">ARS</option>
              <option value="USD">USD</option>
            </select>
            {errorOf("currencyCode")}
          </div>

          {input("date", "Fecha", { type: "date" })}
          {input("category", "Categoría (opcional)", { list: `${id}-categories` })}
          <datalist id={`${id}-categories`}>
            {suggestions.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>

          {input("description", "Descripción (opcional)", { placeholder: "Helado, alfombra…" })}

          <div className="field">
            <label htmlFor={`${id}-cardId`}>Tarjeta</label>
            <select value={values.cardId} onChange={(event) => update("cardId", event.target.value)} {...a11y("cardId")}>
              <option value="">Efectivo / sin tarjeta</option>
              {cards.map((card) => (
                <option key={card.id} value={card.id}>
                  {cardLabel(card)}
                </option>
              ))}
            </select>
            {errorOf("cardId")}
          </div>

          <div className="service-form__actions">
            <button type="button" className="button button--secondary" onClick={onClose} disabled={submitting}>
              Cancelar
            </button>
            <button type="submit" className="button button--primary" disabled={submitting}>
              {submitting ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
