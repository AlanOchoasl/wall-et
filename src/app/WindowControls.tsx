import type { MouseEvent } from "react";

import {
  closeWindow,
  minimizeWindow,
  toggleMaximizeWindow,
} from "../shared/appWindow";
import { Icon, type IconName } from "../shared/Icon";

/** Conserva el foco donde estaba, como los botones de ventana de Windows. */
function keepFocus(event: MouseEvent) {
  event.preventDefault();
}

export function WindowControls({ maximized }: { maximized: boolean }) {
  const controls: { label: string; icon: IconName; action: () => Promise<void> }[] = [
    { label: "Minimizar", icon: "minimize", action: minimizeWindow },
    maximized
      ? { label: "Restaurar", icon: "unmaximize", action: toggleMaximizeWindow }
      : { label: "Maximizar", icon: "maximize", action: toggleMaximizeWindow },
    { label: "Cerrar", icon: "close", action: closeWindow },
  ];

  return (
    <div className="window-controls" role="group" aria-label="Ventana">
      {controls.map(({ label, icon, action }) => (
        <button
          key={icon}
          type="button"
          tabIndex={-1}
          aria-label={`${label} ventana`}
          title={label}
          onMouseDown={keepFocus}
          onClick={() => void action()}
        >
          <Icon name={icon} />
        </button>
      ))}
    </div>
  );
}
