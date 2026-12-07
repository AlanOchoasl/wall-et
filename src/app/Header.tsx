import type { ThemePreference } from "../shared/api";
import { OpenTerminalButton } from "./OpenTerminalButton";

type HeaderProps = {
  sectionTitle: string;
  theme: ThemePreference;
  themeSaving: boolean;
  onThemeChange: (theme: ThemePreference) => void;
};

export function Header({
  sectionTitle,
  theme,
  themeSaving,
  onThemeChange,
}: HeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__title">
        <p className="app-header__eyebrow">Wall-et</p>
        <h1 className="app-header__heading">{sectionTitle}</h1>
      </div>

      <div className="app-header__actions">
        <OpenTerminalButton />

        <section className="app-header__theme" aria-label="Preferencias visuales">
          <p className="app-header__theme-label">Tema</p>
          <div className="app-header__theme-group" role="group" aria-label="Selector de tema">
            <button
              type="button"
              className="button button--secondary button--compact"
              aria-pressed={theme === "dark"}
              onClick={() => onThemeChange("dark")}
              disabled={themeSaving}
            >
              Oscuro
            </button>
            <button
              type="button"
              className="button button--secondary button--compact"
              aria-pressed={theme === "light"}
              onClick={() => onThemeChange("light")}
              disabled={themeSaving}
            >
              Claro
            </button>
          </div>
        </section>
      </div>
    </header>
  );
}
