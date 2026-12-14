import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

import { getIolRateAlert, type IolRateAlertDto, setIolRateAlert } from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { playSound } from "../../shared/sound";
import { trapFocus } from "../../shared/trapFocus";

type Props = {
  onClose: () => void;
  onSaved: (alert: IolRateAlertDto) => void;
};

/** Configura el aviso de TNA de caución en pesos (D-056). */
export function RateAlertModal({ onClose, onSaved }: Props) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [enabled, setEnabled] = useState(true);
  const [threshold, setThreshold] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let active = true;
    getIolRateAlert()
      .then((alert) => {
        if (active) {
          setEnabled(alert.threshold === "" ? true : alert.enabled);
          setThreshold(alert.threshold);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(toCommandError(reason).message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          inputRef.current?.focus();
        }
      });
    return () => {
      active = false;
      previous?.focus();
    };
  }, []);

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
    if (submitting) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const saved = await setIolRateAlert(enabled, threshold);
      void playSound("save");
      onSaved(saved);
    } catch (reason: unknown) {
      setError(toCommandError(reason).message);
      setSubmitting(false);
    }
  }

  const busy = loading || submitting;

  return (
    <div className="modal-backdrop">
      <div
        className="service-modal iol-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        ref={dialogRef}
        onKeyDown={handleKeyDown}
      >
        <h2 id={`${id}-title`}>Aviso de tasa de caución</h2>
        <p className="iol-modal__note">
          Mientras Wall-et está abierta, revisa cada minuto la TNA de colocador en pesos de InvertirOnline y te avisa con
          una notificación de Windows cuando algún plazo alcanza tu mínimo. Es información de mercado, no una
          recomendación.
        </p>

        <form className="service-form" noValidate onSubmit={handleSubmit} aria-busy={busy}>
          <div className="field">
            <label htmlFor={`${id}-threshold`}>TNA mínima de colocador (%)</label>
            <input
              id={`${id}-threshold`}
              ref={inputRef}
              inputMode="decimal"
              autoComplete="off"
              placeholder="Por ejemplo 35,5"
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
              aria-invalid={error !== null}
              aria-describedby={error ? `${id}-error` : undefined}
              disabled={busy}
            />
            {error ? (
              <p className="field__error" id={`${id}-error`} role="alert">
                {error}
              </p>
            ) : null}
          </div>

          <label className="field-check">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              disabled={busy}
            />
            Avisarme
          </label>

          <div className="service-form__actions">
            <button type="button" className="button button--secondary" onClick={onClose} disabled={submitting}>
              Cancelar
            </button>
            <button type="submit" className="button button--primary" disabled={busy}>
              {submitting ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
