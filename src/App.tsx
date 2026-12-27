import { useEffect, useRef, useState } from "react";

import { AppShell } from "./app/AppShell";
import type { AppSectionId } from "./app/navigation";
import { useSound } from "./app/useSound";
import { HomeScreen } from "./features/home/HomeScreen";
import { PortfolioScreen } from "./features/iol/PortfolioScreen";
import { RateAlertWatcher } from "./features/iol/RateAlertWatcher";
import { MovementsScreen } from "./features/movements/MovementsScreen";
import { CaucionesScreen } from "./features/investments/CaucionesScreen";
import { ServicesScreen } from "./features/services/ServicesScreen";
import { SplitScreen } from "./features/split/SplitScreen";
import { setTheme, type ThemePreference } from "./shared/api";
import { IS_WEB } from "./shared/platform";
import { playSound } from "./shared/sound";

function applyTheme(theme: ThemePreference): void {
  document.documentElement.dataset.theme = theme;
}



type AppProps = {
  initialTheme: ThemePreference;
  initialSound?: boolean;
};

export function App({ initialTheme, initialSound = true }: AppProps) {
  const sound = useSound(initialSound);
  const [theme, setThemeState] = useState<ThemePreference>(initialTheme);
  const [themeError, setThemeError] = useState<string | null>(null);
  const [themeSaving, setThemeSaving] = useState(false);
  const latestTheme = useRef<ThemePreference>(initialTheme);
  const [activeSection, setActiveSection] = useState<AppSectionId>("inicio");
  const [caucionesVisited, setCaucionesVisited] = useState(false);
  const [caucionesRefreshToken, setCaucionesRefreshToken] = useState(0);
  const [homeRefreshToken, setHomeRefreshToken] = useState(0);
  const [movementsRefreshToken, setMovementsRefreshToken] = useState(0);
  const [portfolioRefreshToken, setPortfolioRefreshToken] = useState(0);

  useEffect(() => {
    latestTheme.current = theme;
  }, [theme]);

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

    void playSound("navigate");
    setActiveSection(section);
    if (section === "cauciones") {
      setCaucionesVisited(true);
      setCaucionesRefreshToken((token) => token + 1);
    }
    if (section === "movimientos") {
      setMovementsRefreshToken((token) => token + 1);
    }
    if (section === "cartera") {
      setPortfolioRefreshToken((token) => token + 1);
    }
    if (section === "inicio") {
      setHomeRefreshToken((token) => token + 1);
    }
  }

  return (
    <>
    {IS_WEB ? null : <RateAlertWatcher />}
    <AppShell
      activeSection={activeSection}
      onNavigate={handleNavigate}
      theme={theme}
      themeSaving={themeSaving}
      onThemeChange={(nextTheme) => void handleThemeChange(nextTheme)}
      themeError={themeError}
      sound={sound}
      inicio={
        <HomeScreen
          refreshToken={homeRefreshToken}
          onNavigateServices={() => handleNavigate("servicios")}
          onNavigateCauciones={() => handleNavigate("cauciones")}
          onNavigateMovements={() => handleNavigate("movimientos")}
        />
      }
      movimientos={<MovementsScreen refreshToken={movementsRefreshToken} />}
      servicios={<ServicesScreen />}
      cauciones={
        <CaucionesScreen
          refreshToken={caucionesRefreshToken}
          enabled={caucionesVisited}
        />
      }
      cartera={IS_WEB ? null : <PortfolioScreen refreshToken={portfolioRefreshToken} />}
      dividir={<SplitScreen />}
    />
    </>
  );
}
