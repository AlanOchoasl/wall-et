import init, { annual_summary_pdf, invoke, start } from "wall-et-motor-web";

import type { MotorMessage, MotorRequest } from "./messages";

const send = (message: MotorMessage) => self.postMessage(message);

/** La base admite una sola conexión: una pestaña por vez. El turno se libera al cerrarla. */
function takeTurn(): Promise<void> {
  return new Promise((resolve, reject) => {
    const hold = () => {
      resolve();
      return new Promise<never>(() => {});
    };
    navigator.locks
      .request("wall-et", { ifAvailable: true }, (lock) => {
        if (lock) {
          return hold();
        }
        send({ type: "waiting" });
        navigator.locks.request("wall-et", hold).catch(reject);
        return undefined;
      })
      .catch(reject);
  });
}

async function prepare(): Promise<void> {
  await takeTurn();
  await init();
  await start();
  send({ type: "ready" });
}

function parseError(error: unknown): unknown {
  try {
    return JSON.parse(String(error));
  } catch {
    return { code: "unknown", message: "Ocurrió un error inesperado en el motor." };
  }
}

const ready = prepare();
ready.catch((error: unknown) => send({ type: "failed", reason: String(error) }));

self.onmessage = async ({ data }: MessageEvent<MotorRequest>) => {
  const { id, command, args } = data;
  await ready;
  try {
    if (command === "export_annual_summary") {
      const { name, bytes } = annual_summary_pdf(String(args.year));
      send({ type: "file", id, name, bytes });
    } else {
      send({ type: "result", id, value: JSON.parse(invoke(command, JSON.stringify(args))) });
    }
  } catch (error) {
    send({ type: "error", id, error: parseError(error) });
  }
};
