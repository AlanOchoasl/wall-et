import { OpenTerminalButton } from "./OpenTerminalButton";

function formatToday(): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(new Date())
    .replaceAll(" de ", " ");
}

export function Header({ sectionTitle }: { sectionTitle: string }) {
  return (
    <header className="app-header">
      <p className="app-header__path">Wall-et // {sectionTitle}</p>

      <div className="app-header__actions">
        <span className="app-header__date">{formatToday()}</span>
        <OpenTerminalButton />
      </div>
    </header>
  );
}
