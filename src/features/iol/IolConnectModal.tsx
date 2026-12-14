import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

import { iolConnect } from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { playSound } from "../../shared/sound";
import { trapFocus } from "../../shared/trapFocus";

type Props = {
  onClose: () => void;
  onConnected: () => void;
};

/** La contraseña solo vive en este formulario hasta enviarla al backend (D-055). */
export function IolConnectModal({ onClose, onConnected }: Props) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    userRef.current?.focus();
    return () => previous?.focus();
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
      await iolConnect(username, password, remember);
      setPassword("");
      void playSound("save");
      onConnected();
    } catch (reason: unknown) {
      const { field, message } = toCommandError(reason);
      setError({ field: field ?? undefined, message });
      setPassword("");
      setSubmitting(false);
    }
  }

  const fieldError = (name: string) =>
    error?.field === name ? (
      <p className="field__error" id={`${id}-${name}-error`} role="alert">
        {error.message}
      </p>
    ) : null;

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
        <h2 id={`${id}-title`}>Conectar InvertirOnline</h2>
        <p className="iol-modal__note">
          Wall-et solo lee tu saldo y las tasas de caución: no puede operar ni mover dinero. Usá tu usuario y contraseña de
          IOL.
        </p>

        <form className="service-form" noValidate onSubmit={handleSubmit} aria-busy={submitting}>
          {error && !error.field ? (
            <p className="form__error" role="alert">
              {error.message}
            </p>
          ) : null}

          <div className="field">
            <label htmlFor={`${id}-username`}>Usuario o email</label>
            <input
              id={`${id}-username`}
              ref={userRef}
              autoComplete="off"
              spellCheck={false}
              placeholder="El mismo con el que entrás a IOL"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              aria-invalid={error?.field === "username"}
              aria-describedby={error?.field === "username" ? `${id}-username-error` : undefined}
              disabled={submitting}
            />
            {fieldError("username")}
          </div>

          <div className="field">
            <label htmlFor={`${id}-password`}>Contraseña</label>
            <input
              id={`${id}-password`}
              type="password"
              autoComplete="off"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={error?.field === "password"}
              aria-describedby={error?.field === "password" ? `${id}-password-error` : undefined}
              disabled={submitting}
            />
            {fieldError("password")}
          </div>

          <label className="field-check">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              disabled={submitting}
            />
            Recordar en este equipo (Administrador de credenciales de Windows)
          </label>

          <div className="service-form__actions">
            <button type="button" className="button button--secondary" onClick={onClose} disabled={submitting}>
              Cancelar
            </button>
            <button type="submit" className="button button--primary" disabled={submitting}>
              {submitting ? "Conectando…" : "Conectar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
