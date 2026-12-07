import { APP_SECTIONS, type AppSectionId } from "./navigation";

type SidebarProps = {
  activeSection: AppSectionId;
  onNavigate: (section: AppSectionId) => void;
};

export function Sidebar({ activeSection, onNavigate }: SidebarProps) {
  return (
    <aside className="app-sidebar" aria-label="Barra lateral">
      <div className="app-sidebar__brand">
        <span className="app-sidebar__brand-mark" aria-hidden="true">
          W
        </span>
        <span className="app-sidebar__brand-name">Wall-et</span>
      </div>

      <nav className="app-sidebar__nav" aria-label="Navegación principal">
        <ul className="app-sidebar__list">
          {APP_SECTIONS.map((section) => {
            const active = section.id === activeSection;
            return (
              <li key={section.id}>
                <button
                  type="button"
                  className="app-sidebar__item"
                  aria-current={active ? "page" : undefined}
                  onClick={() => onNavigate(section.id)}
                >
                  {section.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
