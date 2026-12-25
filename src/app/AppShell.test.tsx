import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { getAnnualSummary, getAppStatus, setTheme } from "../shared/api";
import type { AnnualSummaryDto } from "../shared/api";

vi.mock("../shared/api", async () => {
  const actual = await vi.importActual<typeof import("../shared/api")>(
    "../shared/api",
  );
  return {
    ...actual,
    getAppStatus: vi.fn(),
    getAnnualSummary: vi.fn(),
    setTheme: vi.fn(),
  };
});

vi.mock("../features/services/ServicesScreen", () => ({
  ServicesScreen: () => <div data-testid="services-screen">Servicios</div>,
}));

const mockedGetAppStatus = vi.mocked(getAppStatus);
const mockedGetAnnualSummary = vi.mocked(getAnnualSummary);
const mockedSetTheme = vi.mocked(setTheme);

function annualSummary(year: string): AnnualSummaryDto {
  return {
    year,
    averageTna: null,
    serviceTotals: {
      ars: { totalCost: { minorUnits: "0", currencyCode: "ARS" }, userShare: { numeratorMinor: "0", denominator: "1", roundedMinor: "0", currencyCode: "ARS" } },
      usd: { totalCost: { minorUnits: "0", currencyCode: "USD" }, userShare: { numeratorMinor: "0", denominator: "1", roundedMinor: "0", currencyCode: "USD" } },
    },
    months: Array.from({ length: 12 }, (_, index) => ({ month: `${year}-${String(index + 1).padStart(2, "0")}`, result: null, investments: [] })),
  };
}

describe("App shell 7.A", () => {
  beforeEach(() => {
    mockedGetAppStatus.mockReset();
    mockedGetAnnualSummary.mockReset();
    mockedSetTheme.mockReset();
    mockedGetAppStatus.mockResolvedValue({
      appName: "App de Finanzas",
      version: "0.1.0",
      databaseReady: true,
      schemaVersion: 1,
      currencyCode: "ARS",
    });
    mockedGetAnnualSummary.mockImplementation(async (year: string) => annualSummary(year));
  });

  it("muestra Inicio como sección inicial con accesos y sin elementos financieros", async () => {
    render(<App initialTheme="dark" />);

    expect(screen.getByRole("heading", { name: "Wall-et", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Suscripciones y servicios:/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Cauciones bursátiles:/ })).toBeInTheDocument();
    expect(screen.queryByText(/KPI/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/gráfico/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/saldo agregado/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/actividad reciente/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/indicador financiero/i)).not.toBeInTheDocument();
  });

  it("navega entre secciones y marca la activa", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);

    expect(screen.getByRole("navigation", { name: "Navegación principal" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    await user.click(screen.getByRole("button", { name: "Suscripciones y servicios" }));
    expect(screen.getByRole("button", { name: "Suscripciones y servicios" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("services-screen")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cauciones bursátiles" }));
    expect(screen.getByRole("button", { name: "Cauciones bursátiles" })).toHaveAttribute("aria-current", "page");
  });

  it("no muestra OpenCode en la navegación", () => {
    render(<App initialTheme="dark" />);
    expect(screen.queryByRole("button", { name: /OpenCode/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/OpenCode/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /terminal/i })).not.toBeInTheDocument();
  });

  it("empieza con el menú contraído y muestra los nombres al expandirlo", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);
    const navigation = within(screen.getByRole("navigation", { name: "Navegación principal" }));

    expect(navigation.queryByText("Suscripciones")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Expandir menú" }));
    expect(navigation.getByText("Suscripciones")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Contraer menú" }));
    expect(navigation.queryByText("Suscripciones")).not.toBeInTheDocument();
  });

  it("conserva lo cargado en Dividir gastos al cambiar de sección", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);

    await user.click(screen.getByRole("button", { name: "Dividir gastos" }));
    await user.type(screen.getByLabelText("Persona"), "Ana");
    await user.click(screen.getByRole("button", { name: "Inicio" }));
    await user.click(screen.getByRole("button", { name: "Dividir gastos" }));

    expect(screen.getByLabelText("Persona")).toHaveValue("Ana");
    expect(screen.getByRole("heading", { name: "Dividir gastos" })).toBeVisible();
  });
});
