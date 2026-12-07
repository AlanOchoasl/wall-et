import { type MouseEvent, useRef, useState } from "react";

import { openTerminal } from "../shared/api";
import { toCommandError } from "../shared/commands";

export function OpenTerminalButton() {
  const openingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick(event: MouseEvent<HTMLButtonElement>): Promise<void> {
    // `detail > 1` es el segundo clic de un doble clic: evita abrir dos terminales.
    if (openingRef.current || event.detail > 1) {
      return;
    }

    openingRef.current = true;
    setError(null);

    try {
      await openTerminal();
    } catch (reason: unknown) {
      setError(toCommandError(reason).message);
    } finally {
      openingRef.current = false;
    }
  }

  return (
    <div className="app-header__terminal">
      <button
        type="button"
        className="button button--secondary button--compact"
        title="Abre una terminal externa en la carpeta del proyecto"
        onClick={(event) => void handleClick(event)}
      >
        Abrir terminal
      </button>
      {error ? (
        <p className="feedback feedback--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
