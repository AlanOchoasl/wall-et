import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

import { App } from "./App";
import { getAppStatus, getMonthlySummary, setTheme } from "./shared/api";

vi.mock("./features/iol/IolBalance", () => ({ IolBalance: () => null }));
vi.mock("./features/iol/MarketRates", () => ({ MarketRates: () => null }));
vi.mock("./features/iol/PortfolioScreen", () => ({ PortfolioScreen: () => null }));
vi.mock("./features/iol/RateAlertWatcher", () => ({ RateAlertWatcher: () => null }));
vi.mock("./features/iol/RepoActivities", () => ({ RepoActivities: () => null }));
vi.mock("./features/movements/LatestMovements", () => ({ LatestMovements: () => null }));
vi.mock("./features/movements/MovementsScreen", () => ({ MovementsScreen: () => null }));
vi.mock("./features/cards/DebitCards", () => ({ DebitCards: () => null }));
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

describe("App theme 7.2/7.3", () => {
  beforeEach(() => {
    mockedGetAppStatus.mockReset();
    mockedGetMonthlySummary.mockReset();
    mockedSetTheme.mockReset();
    mockedGetAppStatus.mockResolvedValue({
      appName: "App de Finanzas",
      version: "0.1.0",
      databaseReady: true,
      schemaVersion: 1,
      currencyCode: "ARS",
    });
    mockedGetMonthlySummary.mockResolvedValue({
      month: "2026-12",
      serviceTotals: {
        ars: {
          totalCost: { minorUnits: "0", currencyCode: "ARS" },
          userShare: { numeratorMinor: "0", denominator: "1", roundedMinor: "0", currencyCode: "ARS" },
        },
        usd: {
          totalCost: { minorUnits: "0", currencyCode: "USD" },
          userShare: { numeratorMinor: "0", denominator: "1", roundedMinor: "0", currencyCode: "USD" },
        },
      },
      investments: [],
    });
    document.documentElement.dataset.theme = "dark";
  });

  afterEach(() => {
    document.documentElement.dataset.theme = "dark";
  });

  it("selector coherente con tema inicial light", async () => {
    render(<App initialTheme="light" />);
    expect(screen.getByRole("switch", { name: "Tema oscuro" })).not.toBeChecked();
  });

  it("cambio manual posterior de tema y persistencia", async () => {
    mockedSetTheme.mockResolvedValue("light");
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);

    await user.click(screen.getByRole("switch", { name: "Tema oscuro" }));

    expect(document.documentElement.dataset.theme).toBe("light");
    await waitFor(() => expect(mockedSetTheme).toHaveBeenCalledWith("light"));
    expect(screen.getByRole("switch", { name: "Tema oscuro" })).not.toBeChecked();
  });

  it("fallo al guardar mantiene tema elegido durante la sesión y muestra error", async () => {
    mockedSetTheme.mockRejectedValue(new Error("db error"));
    const user = userEvent.setup();

    render(<App initialTheme="dark" />);
    await user.click(screen.getByRole("switch", { name: "Tema oscuro" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo guardar el tema"),
    );
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("switch", { name: "Tema oscuro" })).not.toBeChecked();
  });

  it("fallo al guardar oscuro es equivalente", async () => {
    mockedSetTheme.mockRejectedValue(new Error("db error"));
    const user = userEvent.setup();

    render(<App initialTheme="light" />);
    await user.click(screen.getByRole("switch", { name: "Tema oscuro" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo guardar el tema"),
    );
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("switch", { name: "Tema oscuro" })).toBeChecked();
  });
});
