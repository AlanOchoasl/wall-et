import { OpenTerminalButton } from "./OpenTerminalButton";
import { WindowControls } from "./WindowControls";

function formatToday(): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(new Date())
    .replaceAll(" de ", " ");
}

type HeaderProps = { sectionTitle: string; maximized: boolean };

/** También es la barra de la ventana: se arrastra desde las zonas marcadas (D-049). */
export function Header({ sectionTitle, maximized }: HeaderProps) {
  return (
    <header className="app-header" data-tauri-drag-region>
      <p className="app-header__path" data-tauri-drag-region>
        Wall-et // {sectionTitle}
      </p>

      <div className="app-header__actions" data-tauri-drag-region>
        <span className="app-header__date" data-tauri-drag-region>
          {formatToday()}
        </span>
        <OpenTerminalButton />
      </div>

      <WindowControls maximized={maximized} />
    </header>
  );
}
