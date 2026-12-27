/**
 * Reemplaza a `@tauri-apps/api/core` en la versión web: mismos comandos, con el
 * motor corriendo en un worker del navegador (ver `vite.config.ts`).
 */
import type { MotorMessage, MotorRequest } from "./messages";

type Pending = { resolve: (value: never) => void; reject: (error: unknown) => void };

const pending = new Map<number, Pending>();
let worker: Worker | undefined;
let nextId = 0;

/** Aviso mientras la aplicación todavía no se puede mostrar. */
function showNotice(text: string): void {
  const notice = document.createElement("p");
  notice.className = "web-notice";
  notice.setAttribute("role", "status");
  notice.textContent = text;
  document.getElementById("root")?.replaceChildren(notice);
}

function download(name: string, bytes: Uint8Array<ArrayBuffer>): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function settle(id: number, action: (request: Pending) => void): void {
  const request = pending.get(id);
  pending.delete(id);
  if (request) {
    action(request);
  }
}

function handleMessage(message: MotorMessage): void {
  switch (message.type) {
    case "waiting":
      showNotice("Wall-et ya está abierta en otra pestaña. Cerrala para seguir en esta.");
      break;
    case "ready":
      document.querySelector(".web-notice")?.remove();
      break;
    case "failed":
      // Sin motor no hay datos que mostrar: los pedidos quedan sin respuesta.
      console.error(message.reason);
      showNotice(
        "No se pudo abrir Wall-et en este navegador. Actualizalo o probá fuera del modo privado.",
      );
      break;
    case "result":
      settle(message.id, ({ resolve }) => resolve(message.value as never));
      break;
    case "file":
      download(message.name, message.bytes);
      settle(message.id, ({ resolve }) =>
        resolve({ outcome: "exported", path: message.name } as never),
      );
      break;
    case "error":
      settle(message.id, ({ reject }) => reject(message.error));
      break;
  }
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./motor.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<MotorMessage>) => handleMessage(data);
    worker.onerror = (event) => handleMessage({ type: "failed", reason: event.message });
  }
  return worker;
}

export function invoke<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, command, args } satisfies MotorRequest);
  });
}
