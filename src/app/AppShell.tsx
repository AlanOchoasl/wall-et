import type { ReactNode } from "react";

import type { ThemePreference } from "../shared/api";
import { Header } from "./Header";
import { type AppSectionId, getSectionById } from "./navigation";
import { Sidebar } from "./Sidebar";

type AppShellProps = {
  activeSection: AppSectionId;
  onNavigate: (section: AppSectionId) => void;
  theme: ThemePreference;
  themeSaving: boolean;
  onThemeChange: (theme: ThemePreference) => void;
  themeError: string | null;
  inicio: ReactNode;
  servicios: ReactNode;
  cauciones: ReactNode;
};

export function AppShell({
  activeSection,
  onNavigate,
  theme,
  themeSaving,
  onThemeChange,
  themeError,
  inicio,
  servicios,
  cauciones,
}: AppShellProps) {
  const sectionTitle = getSectionById(activeSection).label;

  return (
    <div className="app-layout">
      <Sidebar activeSection={activeSection} onNavigate={onNavigate} />

      <div className="app-layout__main">
        <Header
          sectionTitle={sectionTitle}
          theme={theme}
          themeSaving={themeSaving}
          onThemeChange={onThemeChange}
        />

        <main className="app-layout__content" id="main-content" tabIndex={-1}>
          {themeError ? (
            <p className="app-layout__theme-error" role="alert">
              {themeError}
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
        </main>
      </div>
    </div>
  );
}
