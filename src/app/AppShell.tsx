import type { ReactNode } from "react";

import type { ThemePreference } from "../shared/api";
import { Header } from "./Header";
import { type AppSectionId, getSectionById } from "./navigation";
import { Sidebar } from "./Sidebar";
import type { SoundControl } from "./useSound";
import { useWindowState } from "./useWindowState";

type AppShellProps = {
  activeSection: AppSectionId;
  onNavigate: (section: AppSectionId) => void;
  theme: ThemePreference;
  themeSaving: boolean;
  onThemeChange: (theme: ThemePreference) => void;
  themeError: string | null;
  sound: SoundControl;
  inicio: ReactNode;
  movimientos: ReactNode;
  servicios: ReactNode;
  cauciones: ReactNode;
  cartera?: ReactNode;
  dividir: ReactNode;
};

export function AppShell({
  activeSection,
  onNavigate,
  theme,
  themeSaving,
  onThemeChange,
  themeError,
  sound,
  inicio,
  movimientos,
  servicios,
  cauciones,
  cartera = null,
  dividir,
}: AppShellProps) {
  const sectionTitle = getSectionById(activeSection).label;
  const { maximized, fullscreen } = useWindowState();

  return (
    <div className="app-layout">
      <Sidebar
        activeSection={activeSection}
        onNavigate={onNavigate}
        theme={theme}
        themeSaving={themeSaving}
        onThemeChange={onThemeChange}
        sound={sound}
      />

      <div className="app-layout__main">
        {fullscreen ? null : (
          <Header sectionTitle={sectionTitle} maximized={maximized} />
        )}

        <main className="app-layout__content" id="main-content" tabIndex={-1}>
          {themeError ? (
            <p className="app-layout__theme-error" role="alert">
              {themeError}
            </p>
          ) : null}
          {sound.error ? (
            <p className="app-layout__theme-error" role="alert">
              {sound.error}
            </p>
          ) : null}

          <div
            className="app-section"
            hidden={activeSection !== "inicio"}
            aria-hidden={activeSection !== "inicio"}
            inert={activeSection !== "inicio" ? true : undefined}
          >
            {inicio}
          </div>

          <div
            className="app-section"
            hidden={activeSection !== "movimientos"}
            aria-hidden={activeSection !== "movimientos"}
            inert={activeSection !== "movimientos" ? true : undefined}
          >
            {movimientos}
          </div>

          <div
            className="app-section"
            hidden={activeSection !== "servicios"}
            aria-hidden={activeSection !== "servicios"}
            inert={activeSection !== "servicios" ? true : undefined}
          >
            {servicios}
          </div>

          <div
            className="app-section"
            hidden={activeSection !== "cauciones"}
            aria-hidden={activeSection !== "cauciones"}
            inert={activeSection !== "cauciones" ? true : undefined}
          >
            {cauciones}
          </div>

          <div
            className="app-section"
            hidden={activeSection !== "cartera"}
            aria-hidden={activeSection !== "cartera"}
            inert={activeSection !== "cartera" ? true : undefined}
          >
            {cartera}
          </div>

          <div
            className="app-section"
            hidden={activeSection !== "dividir"}
            aria-hidden={activeSection !== "dividir"}
            inert={activeSection !== "dividir" ? true : undefined}
          >
            {dividir}
          </div>
        </main>
      </div>
    </div>
  );
}
