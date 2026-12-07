import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

import {
  getFeeRates,
  setFeeRates,
  type CurrencyCode,
  type FeeRatesDto,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { trapFocus } from "../../shared/trapFocus";

const FIELDS: { name: keyof FeeRatesDto; label: string }[] = [
  { name: "commission", label: "Comisión anual (%)" },
  { name: "marketFee", label: "Derechos cada 90 días (%)" },
  { name: "vat", label: "IVA (%)" },
];

type FeeRatesModalProps = {
  initialCurrency?: CurrencyCode;
  onClose: () => void;
  onSaved: () => void;
};

type LoadedRates = {
  currencyCode: CurrencyCode;
  values: FeeRatesDto;
  verified: boolean;
};

type FormError = { field?: string; message: string };

export function FeeRatesModal({
  initialCurrency = "ARS",
  onClose,
  onSaved,
}: FeeRatesModalProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const currencyRef = useRef<HTMLSelectElement>(null);
  const [currencyCode, setCurrencyCode] = useState(initialCurrency);
  const [loaded, setLoaded] = useState<LoadedRates | null>(null);
  const [error, setError] = useState<FormError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const rates = loaded?.currencyCode === currencyCode ? loaded : null;
  const generalError =
    error && !FIELDS.some(({ name }) => name === error.field) ? error.message : null;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    currencyRef.current?.focus();

    return () => previouslyFocused?.focus();
  }, []);

  useEffect(() => {
    let current = true;
    getFeeRates(currencyCode)
      .then(({ rates: values, verified }) => {
        if (current) {
          setLoaded({ currencyCode, values, verified });
        }
      })
      .catch((reason: unknown) => {
        if (current) {
          setError({ message: toCommandError(reason).message });
        }
      });

    return () => {
      current = false;
    };
  }, [currencyCode]);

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

    if (!rates || submitting) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await setFeeRates(currencyCode, {
        commission: rates.values.commission.trim(),
        marketFee: rates.values.marketFee.trim(),
        vat: rates.values.vat.trim(),
      });
      onSaved();
    } catch (reason: unknown) {
      setError(toCommandError(reason));
      setSubmitting(false);
    }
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
        <h2 id={`${id}-title`}>Tarifas</h2>

        <form className="service-form" noValidate onSubmit={handleSubmit} aria-busy={submitting}>
          <p className="field__hint">
            Se usan en las cauciones que agregues de ahora en adelante. Las que ya
            cargaste no cambian.
          </p>

          {generalError ? (
            <p className="form__error" role="alert">
              {generalError}
            </p>
          ) : null}

          <div className="field">
            <label htmlFor={`${id}-currency`}>Moneda</label>
            <select
              id={`${id}-currency`}
              ref={currencyRef}
              value={currencyCode}
              onChange={(event) => {
                setCurrencyCode(event.target.value as CurrencyCode);
                setError(null);
              }}
              disabled={submitting}
            >
              <option value="ARS">ARS</option>
              <option value="USD">USD</option>
            </select>
            {rates && !rates.verified ? (
              <p className="field__hint">
                Sin verificar: compará estos valores con una operación real y guardalos
                para confirmarlos.
              </p>
            ) : null}
          </div>

          {FIELDS.map(({ name, label }) => {
            const message = error?.field === name ? error.message : null;
            const errorId = `${id}-${name}-error`;
            return (
              <div className="field" key={name}>
                <label htmlFor={`${id}-${name}`}>{label}</label>
                <input
                  id={`${id}-${name}`}
                  type="text"
                  inputMode="decimal"
                  value={rates?.values[name] ?? ""}
                  onChange={(event) => {
                    if (rates) {
                      setLoaded({
                        ...rates,
                        values: { ...rates.values, [name]: event.target.value },
                      });
                      setError(null);
                    }
                  }}
                  aria-invalid={Boolean(message)}
                  aria-describedby={message ? errorId : undefined}
                  disabled={!rates || submitting}
                />
                {message ? (
                  <p className="field__error" id={errorId} role="alert">
                    {message}
                  </p>
                ) : null}
              </div>
            );
          })}

          <div className="service-form__actions">
            <button
              type="button"
              className="button button--secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={!rates || submitting}
            >
              {submitting ? "Guardando…" : "Guardar tarifas"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
