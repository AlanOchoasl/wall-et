import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import { getAppStatus, getMonthlySummary, setTheme } from "./shared/api";

vi.mock("./shared/api", async () => {
  const actual = await vi.importActual<typeof import("./shared/api")>("./shared/api");
  return {
    ...actual,
    getAppStatus: vi.fn(),
    getMonthlySummary: vi.fn(),
    setTheme: vi.fn(),
  };
});

vi.mock("./features/services/ServicesScreen", () => ({
  ServicesScreen: () => <div data-testid="services-screen" />,
}));

const mockedGetAppStatus = vi.mocked(getAppStatus);
const mockedGetMonthlySummary = vi.mocked(getMonthlySummary);
const mockedSetTheme = vi.mocked(setTheme);

describe("App", () => {
  beforeEach(() => {
    mockedGetAppStatus.mockReset();
    mockedGetMonthlySummary.mockReset();
    mockedSetTheme.mockReset();
    mockedGetMonthlySummary.mockResolvedValue({
      month: "2026-12",
      serviceTotals: {
        ars: {
          totalCost: { minorUnits: "0", currencyCode: "ARS" },
          userShare: { numeratorMinor: "0", denominator: "1", currencyCode: "ARS" },
        },
        usd: {
          totalCost: { minorUnits: "0", currencyCode: "USD" },
          userShare: { numeratorMinor: "0", denominator: "1", currencyCode: "USD" },
        },
      },
      investments: [],
    });
  });

  it("muestra el estado inicial de la aplicación en Inicio", async () => {
    mockedGetAppStatus.mockResolvedValue({
      appName: "App de Finanzas",
      version: "0.1.0",
      databaseReady: true,
      schemaVersion: 1,
      currencyCode: "ARS",
    });

    render(<App initialTheme="dark" />);

    expect(
      screen.getByRole("heading", { name: "Inicio", level: 1 }),
    ).toBeInTheDocument();
    expect(await screen.findByText("0.1.0")).toBeInTheDocument();
    expect(screen.getByText("lista (esquema 1)")).toBeInTheDocument();
    expect(screen.getByText("ARS")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Suscripciones y servicios" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("services-screen")).toBeInTheDocument();
  });

  it("muestra el selector de tema con opciones claro y oscuro", async () => {
    mockedGetAppStatus.mockResolvedValue({
      appName: "App de Finanzas",
      version: "0.1.0",
      databaseReady: true,
      schemaVersion: 1,
      currencyCode: "ARS",
    });

    render(<App initialTheme="dark" />);

    expect(screen.getByRole("button", { name: "Oscuro" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Claro" })).toBeInTheDocument();
  });

  it("muestra un error si el estado no se puede cargar", async () => {
    mockedGetAppStatus.mockRejectedValue(new Error("fallo de conexión"));

    render(<App initialTheme="dark" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "fallo de conexión",
    );
  });

  it("muestra el estado de carga antes de resolver", () => {
    mockedGetAppStatus.mockReturnValue(new Promise(() => {}));

    render(<App initialTheme="dark" />);

    expect(screen.getByText("Cargando estado…")).toBeInTheDocument();
  });
});
