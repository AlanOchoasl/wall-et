import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MotorMessage, MotorRequest } from "./messages";

class FakeWorker {
  static last: FakeWorker;
  sent: MotorRequest[] = [];
  onmessage: ((event: { data: MotorMessage }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;

  constructor() {
    FakeWorker.last = this;
  }

  postMessage(request: MotorRequest): void {
    this.sent.push(request);
  }

  reply(data: MotorMessage): void {
    this.onmessage?.({ data });
  }
}

describe("invoke en la web", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("Worker", FakeWorker);
    document.body.innerHTML = '<div id="root"></div>';
  });

  it("empareja cada respuesta con su pedido aunque lleguen en otro orden", async () => {
    const { invoke } = await import("./invoke");
    const first = invoke("get_theme");
    const second = invoke("get_annual_summary", { year: "2026" });
    const [a, b] = FakeWorker.last.sent;

    expect(b).toMatchObject({ command: "get_annual_summary", args: { year: "2026" } });
    FakeWorker.last.reply({ type: "result", id: b!.id, value: 2 });
    FakeWorker.last.reply({ type: "result", id: a!.id, value: 1 });

    await expect(first).resolves.toBe(1);
    await expect(second).resolves.toBe(2);
  });

  it("rechaza con el error del motor, con su campo", async () => {
    const { invoke } = await import("./invoke");
    const request = invoke("set_theme", { value: "sepia" });
    const error = { code: "validation", message: "Tema inválido", field: "theme" };
    FakeWorker.last.reply({ type: "error", id: FakeWorker.last.sent[0]!.id, error });

    await expect(request).rejects.toEqual(error);
  });

  it("descarga el PDF y responde como el escritorio", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => "blob:pdf");
    const { invoke } = await import("./invoke");
    const request = invoke("export_annual_summary", { year: "2026" });
    const { id } = FakeWorker.last.sent[0]!;
    FakeWorker.last.reply({ type: "file", id, name: "cauciones-2026.pdf", bytes: new Uint8Array(1) });

    await expect(request).resolves.toEqual({ outcome: "exported", path: "cauciones-2026.pdf" });
    expect(click).toHaveBeenCalledOnce();
  });

  it("avisa si está abierta en otra pestaña y saca el aviso cuando le toca", async () => {
    const { invoke } = await import("./invoke");
    void invoke("get_theme");
    FakeWorker.last.reply({ type: "waiting" });
    expect(document.body).toHaveTextContent("ya está abierta en otra pestaña");

    FakeWorker.last.reply({ type: "ready" });
    expect(document.getElementById("root")).toBeEmptyDOMElement();
  });

  it("avisa si el navegador no permite abrir el motor", async () => {
    const { invoke } = await import("./invoke");
    vi.spyOn(console, "error").mockImplementation(() => {});
    void invoke("get_theme");
    FakeWorker.last.reply({ type: "failed", reason: "sin almacenamiento" });
    expect(document.body).toHaveTextContent("No se pudo abrir Wall-et en este navegador");
  });
});
