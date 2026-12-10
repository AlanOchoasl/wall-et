import { useEffect, useId, useRef, useState } from "react";
import type { ComponentProps, FormEvent, KeyboardEvent } from "react";

import {
  createDebitCard,
  type CardNetwork,
  type DebitCardDto,
  type DebitCardInputDto,
  updateDebitCard,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { playSound } from "../../shared/sound";
import { trapFocus } from "../../shared/trapFocus";
import { CARD_COLORS, KNOWN_ISSUERS, suggestCardColor } from "./cardColors";

type Values = {
  issuer: string;
  lastFour: string;
  network: CardNetwork;
  expiry: string;
  alias: string;
  cbu: string;
  color: string;
};
type Field = keyof Values;
const FIELDS: readonly Field[] = ["issuer", "lastFour", "network", "expiry", "alias", "cbu", "color"];

type Props = {
  card?: DebitCardDto;
  onClose: () => void;
  onSaved: () => void;
};

export function DebitCardFormModal({ card, onClose, onSaved }: Props) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const [values, setValues] = useState<Values>(() => ({
    issuer: card?.issuer ?? "",
    lastFour: card?.lastFour ?? "",
    network: card?.network ?? "visa",
    expiry: card?.expiry ?? "",
    alias: card?.alias ?? "",
    cbu: card?.cbu ?? "",
    color: card?.color ?? "violet",
  }));
  const [colorChosen, setColorChosen] = useState(Boolean(card));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    firstRef.current?.focus();
    return () => previous?.focus();
  }, []);

  function update(field: Field, value: string) {
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (field === "issuer" && !colorChosen) {
        next.color = suggestCardColor(value) ?? current.color;
      }
      return next;
    });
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

    const input: DebitCardInputDto = {
      ...values,
      alias: values.alias.trim() || null,
      cbu: values.cbu.trim() || null,
    };
    submittingRef.current = true;
    setSubmitting(true);
    setErrors({});
    setGeneralError(null);

    try {
      if (card) {
        await updateDebitCard(card.id, input);
      } else {
        await createDebitCard(input);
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

  function field(name: Field, label: string, extra: ComponentProps<"input"> = {}) {
    const inputId = `${id}-${name}`;
    const errorId = `${inputId}-error`;
    return (
      <div className="field">
        <label htmlFor={inputId}>{label}</label>
        <input
          id={inputId}
          autoComplete="off"
          value={values[name]}
          onChange={(event) => update(name, event.target.value)}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? errorId : undefined}
          disabled={submitting}
          {...extra}
        />
        {errors[name] ? (
          <p className="field__error" id={errorId} role="alert">
            {errors[name]}
          </p>
        ) : null}
      </div>
    );
  }

  const networkId = `${id}-network`;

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
        <h2 id={`${id}-title`}>{card ? "Editar tarjeta" : "Nueva tarjeta"}</h2>

        <form className="service-form service-form--columns" noValidate onSubmit={handleSubmit} aria-busy={submitting}>
          {generalError ? (
            <p className="form__error" role="alert">
              {generalError}
            </p>
          ) : null}

          {field("issuer", "Empresa", { ref: firstRef, list: `${id}-issuers` })}
          <datalist id={`${id}-issuers`}>
            {KNOWN_ISSUERS.map((issuer) => (
              <option key={issuer} value={issuer} />
            ))}
          </datalist>

          {field("lastFour", "Últimos 4 números", { inputMode: "numeric", maxLength: 4, placeholder: "4253" })}

          <div className="field">
            <label htmlFor={networkId}>Red</label>
            <select
              id={networkId}
              value={values.network}
              onChange={(event) => update("network", event.target.value)}
              disabled={submitting}
            >
              <option value="visa">Visa</option>
              <option value="mastercard">Mastercard</option>
            </select>
          </div>

          {field("expiry", "Vencimiento", { inputMode: "numeric", maxLength: 5, placeholder: "MM/AA" })}
          {field("alias", "Alias (opcional)")}
          {field("cbu", "CBU / CVU (opcional)", { inputMode: "numeric" })}

          <fieldset className="field field--wide card-colors" disabled={submitting}>
            <legend>Color</legend>
            {CARD_COLORS.map((color) => (
              <label key={color.id} className="card-colors__option" data-card-color={color.id} title={color.label}>
                <input
                  type="radio"
                  name={`${id}-color`}
                  value={color.id}
                  checked={values.color === color.id}
                  aria-label={color.label}
                  onChange={() => {
                    setColorChosen(true);
                    update("color", color.id);
                  }}
                />
              </label>
            ))}
            {errors.color ? (
              <p className="field__error" role="alert">
                {errors.color}
              </p>
            ) : null}
          </fieldset>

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
