import { useState } from "react";

import brandIcon from "../assets/wall-et-icon.svg";
import type { ThemePreference } from "../shared/api";
import { Icon } from "../shared/Icon";
import { APP_SECTIONS, type AppSectionId } from "./navigation";

type SidebarProps = {
  activeSection: AppSectionId;
  onNavigate: (section: AppSectionId) => void;
  theme: ThemePreference;
  themeSaving: boolean;
  onThemeChange: (theme: ThemePreference) => void;
};

export function Sidebar({
  activeSection,
  onNavigate,
  theme,
  themeSaving,
  onThemeChange,
}: SidebarProps) {
  const [expanded, setExpanded] = useState(false);
  const dark = theme === "dark";
  const toggleLabel = expanded ? "Contraer menú" : "Expandir menú";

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
          onClick={() => setExpanded(!expanded)}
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
                {expanded ? <span>{section.shortLabel}</span> : null}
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
