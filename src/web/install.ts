/** Instalación de la versión web: uso sin internet y aviso de versión nueva. */

/** Muestra el aviso una sola vez; el usuario elige cuándo actualizar. */
export function showUpdateNotice(onUpdate: () => void): void {
  if (document.querySelector(".web-update")) {
    return;
  }
  const notice = document.createElement("div");
  notice.className = "web-update";
  notice.setAttribute("role", "status");
  const text = document.createElement("span");
  text.textContent = "Hay una versión nueva de Wall-et.";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button button--primary button--compact";
  button.textContent = "Actualizar";
  button.addEventListener("click", () => {
    button.disabled = true;
    onUpdate();
  });
  notice.append(text, button);
  document.body.append(notice);
}

export async function registerOfflineApp(container: ServiceWorkerContainer): Promise<void> {
  const registration = await container.register("/sw.js");

  const offerUpdate = () => {
    const { waiting } = registration;
    // Sin controlador es la primera visita: no hay versión anterior.
    if (waiting && container.controller) {
      showUpdateNotice(() => {
        container.addEventListener("controllerchange", () => location.reload(), { once: true });
        waiting.postMessage("actualizar");
      });
    }
  };

  offerUpdate();
  registration.addEventListener("updatefound", () => {
    registration.installing?.addEventListener("statechange", offerUpdate);
  });
  // Instalada, la aplicación puede quedar abierta días: se busca al volver a ella.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      registration.update().catch(() => {});
    }
  });
}

/** Pinta la barra del sistema con el color del encabezado del tema elegido. */
function syncSystemBar(): void {
  const meta = document.querySelector('meta[name="theme-color"]');
  const color = getComputedStyle(document.documentElement).getPropertyValue("--color-surface-panel");
  meta?.setAttribute("content", color.trim());
}

if (import.meta.env.MODE === "web") {
  new MutationObserver(syncSystemBar).observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  if (matchMedia("(display-mode: standalone)").matches) {
    void navigator.storage?.persist?.();
  }
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    registerOfflineApp(navigator.serviceWorker).catch((error: unknown) => console.error(error));
  }
}
