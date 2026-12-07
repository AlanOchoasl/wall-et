import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ServiceRecordDto, ServiceTotalsDto } from "../../shared/api";
import { ServiceTotalsSummary } from "./ServiceTotalsSummary";

const totals: ServiceTotalsDto = {
  ars: {
    totalCost: { minorUnits: "1600000", currencyCode: "ARS" },
    userShare: {
      numeratorMinor: "20000",
      denominator: "3",
      roundedMinor: "6667",
      currencyCode: "ARS",
    },
  },
  usd: {
    totalCost: { minorUnits: "2000", currencyCode: "USD" },
    userShare: {
      numeratorMinor: "1000",
      denominator: "1",
      roundedMinor: "1000",
      currencyCode: "USD",
    },
  },
};

const zeroTotals: ServiceTotalsDto = {
  ars: {
    totalCost: { minorUnits: "0", currencyCode: "ARS" },
    userShare: {
      numeratorMinor: "0",
      denominator: "1",
      roundedMinor: "0",
      currencyCode: "ARS",
    },
  },
  usd: {
    totalCost: { minorUnits: "0", currencyCode: "USD" },
    userShare: {
      numeratorMinor: "0",
      denominator: "1",
      roundedMinor: "0",
      currencyCode: "USD",
    },
  },
};

describe("ServiceTotalsSummary", () => {
  it("muestra un estado de carga accesible", () => {
    render(<ServiceTotalsSummary services={[]} totals={null} error={null} />);

    expect(
      screen.getByRole("region", { name: "Totales de servicios activos" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Cargando totales…")).toBeInTheDocument();
  });

  it("muestra el error en un alert accesible", () => {
    render(
      <ServiceTotalsSummary services={[]} totals={totals} error="sin conexión totales" />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se pudieron cargar los totales: sin conexión totales",
    );
    expect(screen.queryByText("Mi gasto")).not.toBeInTheDocument();
  });

  it("muestra etiquetas distintas y montos redondeados por moneda", () => {
    render(<ServiceTotalsSummary services={[]} totals={totals} error={null} />);

    const region = within(
      screen.getByRole("region", { name: "Totales de servicios activos" }),
    );
    expect(
      region.getByText("Costo total"),
    ).toBeInTheDocument();
    expect(region.getByText("Mi gasto")).toBeInTheDocument();
    expect(region.getByText("$16.000,00")).toBeInTheDocument();
    expect(region.getByText("En dólares: US$ 20,00")).toBeInTheDocument();
    expect(region.getByText("$66,67")).toBeInTheDocument();
    expect(region.getByText("En dólares: US$ 10,00")).toBeInTheDocument();
  });

  it("muestra ambos totales en cero cuando no hay servicios activos", () => {
    render(<ServiceTotalsSummary services={[]} totals={zeroTotals} error={null} />);

    const region = within(
      screen.getByRole("region", { name: "Totales de servicios activos" }),
    );
    expect(region.getAllByText("$0,00")).toHaveLength(2);
    expect(region.getAllByText("En dólares: US$ 0,00")).toHaveLength(2);
  });

  it("cuenta los servicios activos y los compartidos", () => {
    const services = [1, 2, 4].map((sharedPeopleCount) => ({
      sharedPeopleCount,
    })) as ServiceRecordDto[];
    render(<ServiceTotalsSummary totals={totals} error={null} services={services} />);

    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Compartidos: 2")).toBeInTheDocument();
  });
});
