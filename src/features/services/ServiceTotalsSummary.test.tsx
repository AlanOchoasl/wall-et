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
    render(<ServiceTotalsSummary overview={null} services={[]} totals={null} error={null} />);

    expect(
      screen.getByRole("region", { name: "Totales de servicios activos" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Cargando totales…")).toBeInTheDocument();
  });

  it("muestra el error en un alert accesible", () => {
    render(
      <ServiceTotalsSummary overview={null} services={[]} totals={totals} error="sin conexión totales" />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se pudieron cargar los totales: sin conexión totales",
    );
    expect(screen.queryByText("Mi gasto")).not.toBeInTheDocument();
  });

  it("muestra etiquetas distintas y montos redondeados por moneda", () => {
    render(<ServiceTotalsSummary overview={null} services={[]} totals={totals} error={null} />);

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
    expect(
      region.getByText("En dólares: US$ 10,00 · Servicios activos: 0"),
    ).toBeInTheDocument();
  });

  it("muestra ambos totales en cero cuando no hay servicios activos", () => {
    render(<ServiceTotalsSummary overview={null} services={[]} totals={zeroTotals} error={null} />);

    const region = within(
      screen.getByRole("region", { name: "Totales de servicios activos" }),
    );
    expect(region.getAllByText("$0,00")).toHaveLength(2);
    expect(region.getAllByText(/^En dólares: US\$ 0,00/)).toHaveLength(2);
  });

  it("muestra el próximo cobro y una barra por moneda con los colores de la tabla", () => {
    const services = [{ id: "a" }, { id: "b" }, { id: "c" }] as ServiceRecordDto[];
    const myShare = totals.ars.userShare;
    const { container } = render(
      <ServiceTotalsSummary
        totals={totals}
        error={null}
        services={services}
        overview={{
          ars: [
            { id: "a", name: "Luz", perMille: 333, percentage: "33,3" },
            { id: "c", name: "Gas", perMille: 667, percentage: "66,7" },
          ],
          usd: [{ id: "b", name: "Netflix", perMille: 1000, percentage: "100,0" }],
          nextBilling: {
            day: 20,
            services: [
              { name: "Luz", myShare },
              { name: "Gas", myShare },
            ],
          },
          categories: [],
        }}
      />,
    );

    expect(screen.getByText("Día 20")).toBeInTheDocument();
    expect(screen.getByText("Luz: $66,67 · Gas: $66,67")).toBeInTheDocument();
    expect(screen.getByText(/Servicios activos: 3/)).toBeInTheDocument();
    expect(container.querySelectorAll(".distribution__bar")).toHaveLength(2);
    expect(
      screen
        .getAllByRole("listitem")
        .map((item) => [item.textContent, item.getAttribute("data-color")]),
    ).toEqual([
      ["Luz 33,3 %", "0"],
      ["Gas 66,7 %", "2"],
      ["Netflix 100,0 %", "1"],
    ]);
  });

  it("indica cuando no hay días de cobro y omite la distribución vacía", () => {
    render(
      <ServiceTotalsSummary
        totals={zeroTotals}
        error={null}
        services={[]}
        overview={{ ars: [], usd: [], nextBilling: null, categories: [] }}
      />,
    );

    expect(screen.getByText("Sin días de cobro cargados")).toBeInTheDocument();
    expect(screen.queryByText("Distribución de mi gasto")).not.toBeInTheDocument();
  });
});
