import { useEffect, useRef, useState } from "react";

import { AppShell } from "./app/AppShell";
import type { AppSectionId } from "./app/navigation";
import { HomeScreen } from "./features/home/HomeScreen";
import { CaucionesScreen } from "./features/investments/CaucionesScreen";
import { ServicesScreen } from "./features/services/ServicesScreen";
import { getAppStatus, setTheme, type AppStatus, type ThemePreference } from "./shared/api";

function applyTheme(theme: ThemePreference): void {
  document.documentElement.dataset.theme = theme;
}

function currentMonth(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}`;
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
  const [activeSection, setActiveSection] = useState<AppSectionId>("inicio");
  const [caucionesVisited, setCaucionesVisited] = useState(false);
  const [caucionesRefreshToken, setCaucionesRefreshToken] = useState(0);
  const [month] = useState(currentMonth);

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

  function handleNavigate(section: AppSectionId): void {
    if (section === activeSection) {
      return;
    }

    setActiveSection(section);
    if (section === "cauciones") {
      setCaucionesVisited(true);
      setCaucionesRefreshToken((token) => token + 1);
    }
  }

  return (
    <AppShell
      activeSection={activeSection}
      onNavigate={handleNavigate}
      theme={theme}
      themeSaving={themeSaving}
      onThemeChange={(nextTheme) => void handleThemeChange(nextTheme)}
      themeError={themeError}
      inicio={
        <HomeScreen
          status={status}
          statusError={error}
          onNavigateServices={() => handleNavigate("servicios")}
          onNavigateCauciones={() => handleNavigate("cauciones")}
        />
      }
      servicios={<ServicesScreen />}
      cauciones={
        <CaucionesScreen
          month={month}
          refreshToken={caucionesRefreshToken}
          enabled={caucionesVisited}
        />
      }
    />
  );
}
