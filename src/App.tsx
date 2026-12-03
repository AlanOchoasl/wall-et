import { useEffect, useRef, useState } from "react";

import { ServicesScreen } from "./features/services/ServicesScreen";
import { getAppStatus, setTheme, type AppStatus, type ThemePreference } from "./shared/api";

function applyTheme(theme: ThemePreference): void {
  document.documentElement.dataset.theme = theme;
}

type AppProps = {
  initialTheme: ThemePreference;
};

export function App({ initialTheme }: AppProps) {
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [theme, setThemeState] = useState<ThemePreference>(initialTheme);
  const [themeError, setThemeError] = useState<string | null>(null);
  const [themeSaving, setThemeSaving] = useState(false);
  const latestTheme = useRef<ThemePreference>(initialTheme);

  useEffect(() => {
    latestTheme.current = theme;
  }, [theme]);

  useEffect(() => {
    let active = true;

    getAppStatus()
      .then((value) => {
        if (active) {
          setStatus(value);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "No se pudo obtener el estado de la aplicación.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleThemeChange(nextTheme: ThemePreference): Promise<void> {
    if (nextTheme === latestTheme.current || themeSaving) {
      return;
    }

    setThemeState(nextTheme);
    applyTheme(nextTheme);
    setThemeError(null);
    setThemeSaving(true);

    try {
      const saved = await setTheme(nextTheme);
      if (saved !== nextTheme) {
        setThemeState(saved);
        applyTheme(saved);
      }
    } catch (reason: unknown) {
      setThemeError(
        reason instanceof Error
          ? `No se pudo guardar el tema: ${reason.message}. El tema se mantendrá durante esta sesión.`
          : "No se pudo guardar el tema. El tema se mantendrá durante esta sesión.",
      );
    } finally {
      setThemeSaving(false);
    }
  }

  return (
    <main className="app-shell">
      <h1>App de Finanzas</h1>

      <section aria-label="Preferencias visuales">
        <p>Tema</p>
        <div role="group" aria-label="Selector de tema">
          <button
            type="button"
            aria-pressed={theme === "dark"}
            onClick={() => void handleThemeChange("dark")}
            disabled={themeSaving}
          >
            Oscuro
          </button>
          <button
            type="button"
            aria-pressed={theme === "light"}
            onClick={() => void handleThemeChange("light")}
            disabled={themeSaving}
          >
            Claro
          </button>
        </div>
        {themeError ? <p role="alert">{themeError}</p> : null}
      </section>

      {error ? <p role="alert">{error}</p> : null}

      {status ? (
        <dl className="app-status">
          <div>
            <dt>Versión</dt>
            <dd>{status.version}</dd>
          </div>
          <div>
            <dt>Base de datos</dt>
            <dd>
              {status.databaseReady
                ? `lista (esquema ${status.schemaVersion})`
                : "no disponible"}
            </dd>
          </div>
          <div>
            <dt>Moneda</dt>
            <dd>{status.currencyCode}</dd>
          </div>
        </dl>
      ) : null}

      {!status && !error ? <p>Cargando estado…</p> : null}

      <ServicesScreen />
    </main>
  );
}
