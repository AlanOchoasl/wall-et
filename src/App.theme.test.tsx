import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

import { App } from "./App";
import { getAppStatus, getTheme, setTheme } from "./shared/api";

vi.mock("./shared/api", async () => {
  const actual = await vi.importActual<typeof import("./shared/api")>("./shared/api");
  return {
    ...actual,
    getAppStatus: vi.fn(),
    getTheme: vi.fn(),
    setTheme: vi.fn(),
  };
});

vi.mock("./features/services/ServicesScreen", () => ({
  ServicesScreen: () => <div data-testid="services-screen" />,
}));

const mockedGetAppStatus = vi.mocked(getAppStatus);
const mockedGetTheme = vi.mocked(getTheme);
const mockedSetTheme = vi.mocked(setTheme);

describe("App theme 7.2", () => {
  beforeEach(() => {
    mockedGetAppStatus.mockReset();
    mockedGetTheme.mockReset();
    mockedSetTheme.mockReset();
    mockedGetAppStatus.mockResolvedValue({
      appName: "App de Finanzas",
      version: "0.1.0",
      databaseReady: true,
      schemaVersion: 1,
      currencyCode: "ARS",
    });
    document.documentElement.dataset.theme = "dark";
  });

  afterEach(() => {
    document.documentElement.dataset.theme = "dark";
  });

  it("monta antes de completar getTheme y mantiene dark inicial", async () => {
    let resolveTheme!: (value: "dark" | "light") => void;
    mockedGetTheme.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveTheme = resolve;
        }),
    );

    render(<App />);

    expect(screen.getByRole("heading", { name: "App de Finanzas" })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: "Oscuro" })).toHaveAttribute("aria-pressed", "true");

    resolveTheme("light");
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("light"));
  });

  it("aplica preferencia light persistida después del montaje", async () => {
    mockedGetTheme.mockResolvedValue("light");

    render(<App />);

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("light"));
    expect(screen.getByRole("button", { name: "Claro" })).toHaveAttribute("aria-pressed", "true");
  });

  it("lectura fallida mantiene tema oscuro", async () => {
    mockedGetTheme.mockRejectedValue(new Error("read fail"));

    render(<App />);

    await waitFor(() => expect(mockedGetTheme).toHaveBeenCalled());
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: "Oscuro" })).toHaveAttribute("aria-pressed", "true");
  });

  it("lectura tardía no sobrescribe selección manual posterior", async () => {
    let resolveTheme!: (value: "dark" | "light") => void;
    mockedGetTheme.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveTheme = resolve;
        }),
    );
    mockedSetTheme.mockResolvedValue("light");
    const user = userEvent.setup();

    render(<App />);
    await user.click(screen.getByRole("button", { name: "Claro" }));

    expect(document.documentElement.dataset.theme).toBe("light");
    resolveTheme("dark");
    await waitFor(() => expect(mockedGetTheme).toHaveBeenCalled());
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("button", { name: "Claro" })).toHaveAttribute("aria-pressed", "true");
  });

  it("si falla persistencia mantiene tema elegido y muestra error", async () => {
    mockedGetTheme.mockResolvedValue("dark");
    mockedSetTheme.mockRejectedValue(new Error("db error"));
    const user = userEvent.setup();

    render(<App />);
    await user.click(screen.getByRole("button", { name: "Claro" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo guardar el tema"),
    );
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("button", { name: "Claro" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText(/guardad[oa]/i)).not.toBeInTheDocument();
  });

  it("fallo de persistencia al seleccionar oscuro es equivalente", async () => {
    document.documentElement.dataset.theme = "light";
    mockedGetTheme.mockResolvedValue("light");
    mockedSetTheme.mockRejectedValue(new Error("db error"));
    const user = userEvent.setup();

    render(<App />);
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("light"));
    await user.click(screen.getByRole("button", { name: "Oscuro" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo guardar el tema"),
    );
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("button", { name: "Oscuro" })).toHaveAttribute("aria-pressed", "true");
  });
});
