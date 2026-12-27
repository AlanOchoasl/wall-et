import { useEffect, useState } from "react";

import {
  getWindowState,
  onWindowResized,
  toggleFullscreen,
  type WindowState,
} from "../shared/appWindow";

import { IS_WEB } from "../shared/platform";

/** Sigue el estado de la ventana y alterna la pantalla completa con F11 (D-049). */
export function useWindowState(): WindowState {
  const [state, setState] = useState<WindowState>({
    maximized: false,
    fullscreen: false,
  });

  useEffect(() => {
    if (IS_WEB) {
      return;
    }

    let active = true;
    let toggling = false;
    let stopListening: (() => void) | undefined;

    async function refresh(): Promise<void> {
      try {
        const next = await getWindowState();
        if (active) {
          setState(next);
        }
      } catch {
        // Fuera de Tauri no hay ventana que consultar.
      }
    }

    async function handleKeyDown(event: KeyboardEvent): Promise<void> {
      if (event.key !== "F11") {
        return;
      }

      event.preventDefault();
      if (event.repeat || toggling) {
        return;
      }

      toggling = true;
      try {
        await toggleFullscreen();
      } catch {
        // Si el sistema no lo permite, la ventana queda como estaba.
      } finally {
        toggling = false;
      }
      await refresh();
    }

    const onKeyDown = (event: KeyboardEvent) => void handleKeyDown(event);

    void refresh();
    onWindowResized(() => void refresh())
      .then((stop) => {
        if (active) {
          stopListening = stop;
        } else {
          stop();
        }
      })
      .catch(() => {});
    window.addEventListener("keydown", onKeyDown);

    return () => {
      active = false;
      stopListening?.();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return state;
}
