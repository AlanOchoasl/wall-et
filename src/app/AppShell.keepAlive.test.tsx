import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { getAppStatus, getMonthlySummary, setTheme } from "../shared/api";

vi.mock("../shared/api", async () => {
  const actual = await vi.importActual<typeof import("../shared/api")>(
    "../shared/api",
  );
  return {
    ...actual,
    getAppStatus: vi.fn(),
    getMonthlySummary: vi.fn(),
    setTheme: vi.fn(),
  };
});

let servicesUnmounts = 0;

vi.mock("../features/services/ServicesScreen", async () => {
  const React = await vi.importActual<typeof import("react")>("react");
  function ServicesScreenMock() {
    const [count, setCount] = React.useState(0);
    React.useEffect(() => {
      return () => {
        servicesUnmounts += 1;
      };
    }, []);
    return (
      <div>
        <div data-testid="services-screen">Servicios</div>
        <button type="button" onClick={() => setCount((value) => value + 1)}>
          Incrementar servicio
        </button>
        <span data-testid="services-count">{count}</span>
      </div>
    );
  }
  return { ServicesScreen: ServicesScreenMock };
});

const mockedGetAppStatus = vi.mocked(getAppStatus);
const mockedGetMonthlySummary = vi.mocked(getMonthlySummary);

describe("App shell keep-alive 7.A", () => {
  beforeEach(() => {
    servicesUnmounts = 0;
    mockedGetAppStatus.mockReset();
    mockedGetMonthlySummary.mockReset();
    vi.mocked(setTheme).mockReset();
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

  it("conserva estado local de ServicesScreen al navegar", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);

    await user.click(screen.getByRole("button", { name: "Suscripciones y servicios" }));
    await user.click(screen.getByRole("button", { name: "Incrementar servicio" }));
    expect(screen.getByTestId("services-count")).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "Inicio" }));
    await user.click(screen.getByRole("button", { name: "Suscripciones y servicios" }));

    expect(screen.getByTestId("services-count")).toHaveTextContent("1");
    expect(servicesUnmounts).toBe(0);
  });

  it("consulta Cauciones con deltas exactos y sin consulta inicial", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);

    expect(mockedGetMonthlySummary).toHaveBeenCalledTimes(0);

    await user.click(screen.getByRole("button", { name: "Cauciones bursátiles" }));
    expect(mockedGetMonthlySummary).toHaveBeenCalledTimes(1);
    const firstMonth = mockedGetMonthlySummary.mock.calls[0]?.[0];
    expect(firstMonth).toMatch(/^\d{4}-\d{2}$/);
    expect(mockedGetMonthlySummary).toHaveBeenLastCalledWith(firstMonth);

    await user.click(screen.getByRole("button", { name: "Inicio" }));
    expect(mockedGetMonthlySummary).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cauciones bursátiles" }));
    expect(mockedGetMonthlySummary).toHaveBeenCalledTimes(2);
    expect(mockedGetMonthlySummary).toHaveBeenLastCalledWith(firstMonth);

    await user.click(screen.getByRole("button", { name: "Cauciones bursátiles" }));
    expect(mockedGetMonthlySummary).toHaveBeenCalledTimes(2);
  });
});
