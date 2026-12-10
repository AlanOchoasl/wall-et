import { render, screen } from "@testing-library/react";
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

let servicesUnmounts = 0;

vi.mock("../features/services/ServicesScreen", async () => {
  const React = await vi.importActual<typeof import("react")>("react");
  function ServicesScreenMock() {
    const [count, setCount] = React.useState(0);
    React.useEffect(() => () => { servicesUnmounts += 1; }, []);
    return (
      <div>
        <div data-testid="services-screen">Servicios</div>
        <button type="button" onClick={() => setCount((value) => value + 1)}>Incrementar servicio</button>
        <span data-testid="services-count">{count}</span>
      </div>
    );
  }
  return { ServicesScreen: ServicesScreenMock };
});

const mockedGetAppStatus = vi.mocked(getAppStatus);
const mockedGetAnnualSummary = vi.mocked(getAnnualSummary);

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

describe("App shell keep-alive 7.A", () => {
  beforeEach(() => {
    servicesUnmounts = 0;
    mockedGetAppStatus.mockReset();
    mockedGetAnnualSummary.mockReset();
    vi.mocked(setTheme).mockReset();
    mockedGetAppStatus.mockResolvedValue({
      appName: "App de Finanzas",
      version: "0.1.0",
      databaseReady: true,
      schemaVersion: 1,
      currencyCode: "ARS",
    });
    mockedGetAnnualSummary.mockImplementation(async (year: string) => annualSummary(year));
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

  // Inicio también consulta el ejercicio al montarse y al volver a él (D-050).
  it("consulta Cauciones con deltas exactos y sin consulta inicial", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);
    const year = String(new Date().getFullYear());

    expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cauciones bursátiles" }));
    expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(2);
    expect(mockedGetAnnualSummary).toHaveBeenLastCalledWith(year);

    await user.click(screen.getByRole("button", { name: "Inicio" }));
    expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(3);

    await user.click(screen.getByRole("button", { name: "Cauciones bursátiles" }));
    expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(4);
    expect(mockedGetAnnualSummary).toHaveBeenLastCalledWith(year);

    await user.click(screen.getByRole("button", { name: "Cauciones bursátiles" }));
    expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(4);
  });
});
