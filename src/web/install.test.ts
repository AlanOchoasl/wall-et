import { afterEach, expect, it, vi } from "vitest";

import { registerOfflineApp, showUpdateNotice, trackVisibleArea } from "./install";

afterEach(() => document.body.replaceChildren());

function fakeContainer(options: { waiting: boolean; controlled: boolean }) {
  const waiting = options.waiting ? { postMessage: vi.fn() } : null;
  const registration = Object.assign(new EventTarget(), {
    waiting,
    installing: null as EventTarget | null,
    update: vi.fn(() => Promise.resolve()),
  });
  const container = Object.assign(new EventTarget(), {
    controller: options.controlled ? {} : null,
    register: vi.fn(() => Promise.resolve(registration)),
  });
  return { waiting, registration, container: container as unknown as ServiceWorkerContainer };
}

it("avisa que hay una versión nueva y la aplica recién cuando el usuario acepta", async () => {
  const { waiting, container } = fakeContainer({ waiting: true, controlled: true });
  await registerOfflineApp(container);

  expect(document.querySelector('[role="status"]')).toHaveTextContent("Hay una versión nueva de Wall-et.");
  expect(waiting?.postMessage).not.toHaveBeenCalled();
  document.querySelector("button")?.click();
  expect(waiting?.postMessage).toHaveBeenCalledWith("actualizar");
});

it("avisa si la versión nueva llega con la aplicación abierta", async () => {
  const { registration, container } = fakeContainer({ waiting: false, controlled: true });
  await registerOfflineApp(container);
  expect(document.querySelector(".web-update")).toBeNull();

  registration.installing = new EventTarget();
  registration.dispatchEvent(new Event("updatefound"));
  Object.assign(registration, { waiting: { postMessage: vi.fn() } });
  registration.installing.dispatchEvent(new Event("statechange"));
  expect(document.querySelector(".web-update")).not.toBeNull();
});

it("no avisa en la primera visita", async () => {
  await registerOfflineApp(fakeContainer({ waiting: true, controlled: false }).container);
  expect(document.querySelector(".web-update")).toBeNull();
});

it("no repite el aviso", () => {
  showUpdateNotice(() => {});
  showUpdateNotice(() => {});
  expect(document.querySelectorAll(".web-update")).toHaveLength(1);
});

it("mide la parte visible con el teclado abierto y vuelve la página a su lugar al cerrarlo", () => {
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const viewport = Object.assign(new EventTarget(), { scale: 1, height: 400, offsetTop: 30 });
  trackVisibleArea(viewport as unknown as VisualViewport);
  const { style } = document.documentElement;
  const field = document.body.appendChild(document.createElement("input"));
  field.scrollIntoView = vi.fn();
  field.focus();

  viewport.dispatchEvent(new Event("resize"));
  expect(style.getPropertyValue("--visible-height")).toBe("400px");
  expect(style.getPropertyValue("--visible-top")).toBe("30px");
  expect(scrollTo).not.toHaveBeenCalled();

  field.blur();
  viewport.dispatchEvent(new Event("resize"));
  expect(style.getPropertyValue("--visible-height")).toBe("");
  expect(scrollTo).toHaveBeenCalledWith(0, 0);
});
