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

/** El teclado del iPhone tapa la página sin achicarla: mide lo que queda a la vista. */
export function trackVisibleArea(viewport: VisualViewport): void {
  const { style } = document.documentElement;
  const editing = () => document.activeElement?.matches("input, select, textarea") ?? false;
  const update = () => {
    if (editing() && viewport.scale <= 1.01) {
      style.setProperty("--visible-height", `${viewport.height}px`);
      style.setProperty("--visible-top", `${viewport.offsetTop}px`);
    } else {
      style.removeProperty("--visible-height");
      style.removeProperty("--visible-top");
      // Al cerrar el teclado, el iPhone puede dejar la página corrida hacia arriba.
      if (viewport.scale <= 1.01) {
        window.scrollTo(0, 0);
      }
    }
  };
  document.addEventListener("focusout", () => requestAnimationFrame(update));
  viewport.addEventListener("resize", () => {
    update();
    if (editing()) {
      document.activeElement?.scrollIntoView({ block: "center" });
    }
  });
  viewport.addEventListener("scroll", update);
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
  if (window.visualViewport) {
    trackVisibleArea(window.visualViewport);
  }
  if (matchMedia("(display-mode: standalone)").matches) {
    void navigator.storage?.persist?.();
  }
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    registerOfflineApp(navigator.serviceWorker).catch((error: unknown) => console.error(error));
  }
}
