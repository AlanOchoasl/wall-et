import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getMonthlySummary,
  type InvestmentSummaryDto,
  type MonthlySummaryDto,
  type ServiceTotalsDto,
} from "../../shared/api";
import { InvestmentsScreen } from "./InvestmentsScreen";

vi.mock("../../shared/api", () => ({
  getMonthlySummary: vi.fn(),
}));

const mockedGetMonthlySummary = vi.mocked(getMonthlySummary);

const serviceTotals: ServiceTotalsDto = {
  ars: {
    totalCost: { minorUnits: "1600000", currencyCode: "ARS" },
    userShare: {
      numeratorMinor: "20000",
      denominator: "3",
      currencyCode: "ARS",
    },
  },
  usd: {
    totalCost: { minorUnits: "2000", currencyCode: "USD" },
    userShare: {
      numeratorMinor: "1000",
      denominator: "1",
      currencyCode: "USD",
    },
  },
};

function investment(
  month: string,
  expensesMinorUnits: string,
): InvestmentSummaryDto {
  return {
    record: {
      id: "00000000-0000-4000-8000-000000000001",
      month,
      currencyCode: "ARS",
      capital: { minorUnits: "10000000", currencyCode: "ARS" },
      tna: "25,50",
      termDays: 30,
      taxes: { minorUnits: "50000", currencyCode: "ARS" },
      createdAt: "2026-03-01T00:00:00.000Z",
      updatedAt: "2026-03-01T00:00:00.000Z",
    },
    derived: {
      monthlyExpenses: {
        numeratorMinor: expensesMinorUnits,
        denominator: "1",
        currencyCode: "ARS",
      },
      grossYield: {
        definitive: {
          status: "disponible",
          reason: null,
          value: {
            numeratorMinor: "100000",
            denominator: "1",
            currencyCode: "ARS",
          },
        },
        provisional: {
          status: "disponible",
          reason: null,
          value: {
            numeratorMinor: "100000",
            denominator: "1",
            currencyCode: "ARS",
          },
        },
      },
      netYield: {
        definitive: {
          status: "disponible",
          reason: null,
          value: {
            numeratorMinor: "50000",
            denominator: "1",
            currencyCode: "ARS",
          },
        },
        provisional: {
          status: "disponible",
          reason: null,
          value: {
            numeratorMinor: "50000",
            denominator: "1",
            currencyCode: "ARS",
          },
        },
      },
      coverage: {
        definitive: {
          status: "disponible",
          reason: null,
          value: { outcome: "covered" },
        },
        provisional: {
          status: "disponible",
          reason: null,
          value: { outcome: "covered" },
        },
      },
    },
  };
}

function monthlySummary(
  month: string,
  expensesMinorUnits = "550000",
): MonthlySummaryDto {
  return {
    month,
    serviceTotals: serviceTotals,
    investments: [investment(month, expensesMinorUnits)],
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}

describe("InvestmentsScreen", () => {
  beforeEach(() => {
    mockedGetMonthlySummary.mockReset();
  });

  it("consulta el resumen del mes al montar y muestra totales e inversiones", async () => {
    mockedGetMonthlySummary.mockResolvedValue(monthlySummary("2026-03"));

    render(<InvestmentsScreen month="2026-03" />);

    expect(await screen.findByRole("table", { name: "Inversiones" })).toBeInTheDocument();
    expect(mockedGetMonthlySummary).toHaveBeenCalledWith("2026-03");

    const totals = within(
      screen.getByRole("region", { name: "Totales de servicios activos" }),
    );
    expect(totals.getByText("ARS 16000,00")).toBeInTheDocument();
    expect(totals.getByText("ARS 200,00 ÷ 3")).toBeInTheDocument();

    const table = within(screen.getByRole("table", { name: "Inversiones" }));
    expect(table.getByText("ARS 5500,00")).toBeInTheDocument();
  });

  it("vuelve a consultar el resumen al reactivarse la pantalla", async () => {
    mockedGetMonthlySummary
      .mockResolvedValueOnce(monthlySummary("2026-03", "550000"))
      .mockResolvedValueOnce(monthlySummary("2026-03", "700000"));

    const firstMount = render(<InvestmentsScreen month="2026-03" />);
    expect(await screen.findByText("ARS 5500,00")).toBeInTheDocument();

    firstMount.unmount();

    render(<InvestmentsScreen month="2026-03" />);

    expect(await screen.findByText("ARS 7000,00")).toBeInTheDocument();
    expect(screen.queryByText("ARS 5500,00")).not.toBeInTheDocument();
    expect(mockedGetMonthlySummary).toHaveBeenCalledTimes(2);
  });

  it("ignora una respuesta tardía de un mes anterior", async () => {
    const previous = deferred<MonthlySummaryDto>();
    const current = deferred<MonthlySummaryDto>();
    mockedGetMonthlySummary
      .mockReturnValueOnce(previous.promise)
      .mockReturnValueOnce(current.promise);

    const { rerender } = render(<InvestmentsScreen month="2026-01" />);
    rerender(<InvestmentsScreen month="2026-02" />);

    await act(async () => {
      current.resolve(monthlySummary("2026-02", "700000"));
    });

    expect(await screen.findByText("ARS 7000,00")).toBeInTheDocument();

    await act(async () => {
      previous.resolve(monthlySummary("2026-01", "550000"));
    });

    expect(screen.getByText("ARS 7000,00")).toBeInTheDocument();
    expect(screen.queryByText("ARS 5500,00")).not.toBeInTheDocument();
  });

  it("muestra el error y oculta datos previos cuando falla una consulta posterior", async () => {
    mockedGetMonthlySummary
      .mockResolvedValueOnce(monthlySummary("2026-01"))
      .mockRejectedValueOnce(new Error("sin conexión"));

    const { rerender } = render(<InvestmentsScreen month="2026-01" />);
    expect(await screen.findByText("ARS 5500,00")).toBeInTheDocument();

    rerender(<InvestmentsScreen month="2026-02" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo cargar el resumen mensual: sin conexión",
    );
    expect(screen.queryByText("ARS 5500,00")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("muestra el estado vacío cuando el mes no tiene inversiones", async () => {
    mockedGetMonthlySummary.mockResolvedValue({
      ...monthlySummary("2026-03"),
      investments: [],
    });

    render(<InvestmentsScreen month="2026-03" />);

    expect(
      await screen.findByText("No hay inversiones para el mes seleccionado"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Totales de servicios activos" }),
    ).toBeInTheDocument();
  });

  it("vuelve a consultar cuando cambia refreshToken", async () => {
    mockedGetMonthlySummary
      .mockResolvedValueOnce(monthlySummary("2026-03", "550000"))
      .mockResolvedValueOnce(monthlySummary("2026-03", "700000"));

    const { rerender } = render(
      <InvestmentsScreen month="2026-03" refreshToken={0} />,
    );

    expect(await screen.findByText("ARS 5500,00")).toBeInTheDocument();
    expect(mockedGetMonthlySummary).toHaveBeenCalledTimes(1);

    rerender(<InvestmentsScreen month="2026-03" refreshToken={1} />);

    expect(await screen.findByText("ARS 7000,00")).toBeInTheDocument();
    expect(mockedGetMonthlySummary).toHaveBeenCalledTimes(2);
    expect(mockedGetMonthlySummary).toHaveBeenLastCalledWith("2026-03");
  });
});
