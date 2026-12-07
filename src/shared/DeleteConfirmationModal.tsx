import { useEffect, useId, useRef } from "react";
import type { FormEvent, KeyboardEvent } from "react";

import { trapFocus } from "./trapFocus";

type DeleteConfirmationModalProps = {
  title: string;
  message: string;
  error: string | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeleteConfirmationModal({
  title,
  message,
  error,
  busy,
  onCancel,
  onConfirm,
}: DeleteConfirmationModalProps) {
  const generatedId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const submittingRef = useRef(false);

  const titleId = `${generatedId}-title`;
  const descriptionId = `${generatedId}-description`;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    cancelRef.current?.focus();

    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    if (!busy) {
      submittingRef.current = false;
    }
  }, [busy]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      if (!busy) {
        event.preventDefault();
        onCancel();
      }

      return;
    }

    trapFocus(event, dialogRef.current);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    onConfirm();
  }

  return (
    <div className="modal-backdrop">
      <div
        className="service-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-busy={busy ? "true" : undefined}
        ref={dialogRef}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId}>{title}</h2>

        <form
          className="service-form"
          noValidate
          onSubmit={handleSubmit}
          aria-busy={busy}
        >
          <p id={descriptionId}>
            {message}
          </p>

          {error ? (
            <p className="form__error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="service-form__actions">
            <button
              type="button"
              ref={cancelRef}
              className="button button--secondary"
              onClick={onCancel}
              disabled={busy}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--danger"
              disabled={busy}
            >
              {busy ? "Eliminando…" : "Eliminar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
