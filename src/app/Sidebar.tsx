import { useState } from "react";

import brandIcon from "../assets/wall-et-icon.svg";
import type { ThemePreference } from "../shared/api";
import { Icon } from "../shared/Icon";
import { playSound } from "../shared/sound";
import { APP_SECTIONS, type AppSectionId } from "./navigation";
import type { SoundControl } from "./useSound";

type SidebarProps = {
  activeSection: AppSectionId;
  onNavigate: (section: AppSectionId) => void;
  theme: ThemePreference;
  themeSaving: boolean;
  onThemeChange: (theme: ThemePreference) => void;
  sound: SoundControl;
};

export function Sidebar({
  activeSection,
  onNavigate,
  theme,
  themeSaving,
  onThemeChange,
  sound,
}: SidebarProps) {
  const [expanded, setExpanded] = useState(false);
  const dark = theme === "dark";
  const toggleLabel = expanded ? "Contraer menú" : "Expandir menú";
  const soundIcon = sound.enabled ? "sound" : "muted";

  function handleToggle() {
    void playSound(expanded ? "close" : "open");
    setExpanded(!expanded);
  }

  return (
    <aside
      className="app-sidebar"
      aria-label="Barra lateral"
      data-expanded={expanded}
    >
      <div className="app-sidebar__brand">
        <img className="app-sidebar__brand-mark" src={brandIcon} alt="" />
        {expanded ? (
          <span className="app-sidebar__brand-name">Wall-et</span>
        ) : null}
        <button
          type="button"
          className="icon-button app-sidebar__toggle"
          aria-label={toggleLabel}
          aria-expanded={expanded}
          title={toggleLabel}
          onClick={handleToggle}
        >
          <Icon name="panel" />
        </button>
      </div>

      <nav className="app-sidebar__nav" aria-label="Navegación principal">
        <ul className="app-sidebar__list">
          {APP_SECTIONS.map((section) => (
            <li key={section.id}>
              <button
                type="button"
                className="app-sidebar__item"
                aria-label={section.label}
                aria-current={section.id === activeSection ? "page" : undefined}
                title={expanded ? undefined : section.label}
                onClick={() => onNavigate(section.id)}
              >
                <Icon name={section.icon} />
                {expanded ? <span className="app-sidebar__label">{section.shortLabel}</span> : null}
                <span className="app-sidebar__tab" aria-hidden="true">{section.tabLabel}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="app-sidebar__footer">
        <button
          type="button"
          role="switch"
          className="theme-switch"
          aria-label="Sonidos"
          aria-checked={sound.enabled}
          title={sound.enabled ? "Desactivar sonidos" : "Activar sonidos"}
          disabled={sound.saving}
          onClick={() => sound.onChange(!sound.enabled)}
        >
          {expanded ? (
            <>
              <Icon name={soundIcon} />
              <span className="theme-switch__label">Sonidos</span>
            </>
          ) : null}
          <span className="theme-switch__track">
            <span className="theme-switch__thumb">
              {expanded ? null : <Icon name={soundIcon} />}
            </span>
          </span>
        </button>
        <button
          type="button"
          role="switch"
          className="theme-switch"
          aria-label="Tema oscuro"
          aria-checked={dark}
          title={dark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
          disabled={themeSaving}
          onClick={() => onThemeChange(dark ? "light" : "dark")}
        >
          {expanded ? (
            <>
              <Icon name={dark ? "moon" : "sun"} />
              <span className="theme-switch__label">Tema</span>
            </>
          ) : null}
          <span className="theme-switch__track">
            <span className="theme-switch__thumb">
              {expanded ? null : <Icon name={dark ? "moon" : "sun"} />}
            </span>
          </span>
        </button>
      </div>
    </aside>
  );
}
