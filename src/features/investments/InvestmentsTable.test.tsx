import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { AnnualMonthSummaryDto, InvestmentSummaryDto } from "../../shared/api";
import { InvestmentsTable } from "./InvestmentsTable";

const arsInvestment: InvestmentSummaryDto = {
  record: {
    id: "inv-ars",
    month: "2026-01",
    currencyCode: "ARS",
    capital: { minorUnits: "10000000", currencyCode: "ARS" },
    tna: "25,50",
    termDays: 30,
    taxes: { minorUnits: "50000", currencyCode: "ARS" },
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
  derived: {
    monthlyExpenses: { numeratorMinor: "550000", denominator: "1", roundedMinor: "550000", currencyCode: "ARS" },
    grossYield: {
      definitive: { status: "no_disponible", reason: "pending_gross_yield_formula", value: null },
      provisional: { status: "provisional", reason: "approved_demo_pv01", value: { numeratorMinor: "36500", denominator: "1", roundedMinor: "36500", currencyCode: "ARS" } },
    },
    netYield: {
      definitive: { status: "no_disponible", reason: "pending_net_yield_treatment", value: null },
      provisional: { status: "provisional", reason: "approved_demo_pv02", value: { numeratorMinor: "-10000", denominator: "1", roundedMinor: "-10000", currencyCode: "ARS" } },
    },
    coverage: {
      definitive: { status: "no_disponible", reason: "pending_net_yield", value: null },
      provisional: { status: "provisional", reason: "approved_demo_pv03", value: { outcome: "deficit", amount: { numeratorMinor: "150000", denominator: "1", roundedMinor: "150000", currencyCode: "ARS" } } },
    },
  },
};

const usdInvestment: InvestmentSummaryDto = {
  record: {
    id: "inv-usd",
    month: "2026-02",
    currencyCode: "USD",
    capital: { minorUnits: "200000", currencyCode: "USD" },
    tna: "5,00",
    termDays: 15,
    taxes: { minorUnits: "0", currencyCode: "USD" },
    createdAt: "2026-02-01T00:00:00Z",
    updatedAt: "2026-02-01T00:00:00Z",
  },
  derived: {
    monthlyExpenses: { numeratorMinor: "10000", denominator: "1", roundedMinor: "10000", currencyCode: "USD" },
    grossYield: {
      definitive: { status: "disponible", reason: null, value: { numeratorMinor: "200", denominator: "1", roundedMinor: "200", currencyCode: "USD" } },
      provisional: { status: "disponible", reason: null, value: { numeratorMinor: "300", denominator: "1", roundedMinor: "300", currencyCode: "USD" } },
    },
    netYield: {
      definitive: { status: "disponible", reason: null, value: { numeratorMinor: "100", denominator: "1", roundedMinor: "100", currencyCode: "USD" } },
      provisional: { status: "disponible", reason: null, value: { numeratorMinor: "150", denominator: "1", roundedMinor: "150", currencyCode: "USD" } },
    },
    coverage: {
      definitive: { status: "disponible", reason: null, value: { outcome: "covered" } },
      provisional: { status: "disponible", reason: null, value: { outcome: "covered" } },
    },
  },
};

const noVerdictInvestment: InvestmentSummaryDto = {
  ...usdInvestment,
  record: { ...usdInvestment.record, id: "inv-sin-veredicto", month: "2026-03" },
  derived: {
    ...usdInvestment.derived,
    coverage: {
      definitive: {
        status: "disponible",
        reason: null,
        value: { outcome: "incompatible_currencies" },
      },
      provisional: {
        status: "disponible",
        reason: null,
        value: { outcome: "zero_expenses" },
      },
    },
  },
};

function annualMonths(items: InvestmentSummaryDto[]): AnnualMonthSummaryDto[] {
  return Array.from({ length: 12 }, (_, index) => {
    const month = `2026-${String(index + 1).padStart(2, "0")}`;
    return { month, investments: items.filter((item) => item.record.month === month) };
  });
}

describe("InvestmentsTable", () => {
  it("mantiene la estructura de once columnas en cada ejercicio", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment])} />);

    const headers = within(screen.getByRole("table", { name: "Inversiones" }))
      .getAllByRole("columnheader")
      .map((header) => header.textContent);

    expect(headers).toEqual([
      "Mes",
      "Moneda",
      "Capital invertido",
      "TNA",
      "Plazo (días)",
      "Impuestos",
      "Rendimiento bruto",
      "Gastos del mes",
      "Rendimiento neto",
      "Cobertura",
      "Acciones",
    ]);
  });

  it("renderiza 12 meses y marca meses vacíos", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment])} />);

    const table = screen.getByRole("table", { name: "Inversiones" });
    expect(within(table).getAllByRole("rowheader")).toHaveLength(12);
    expect(within(table).getByRole("rowheader", { name: /Enero.*2026/ })).toBeInTheDocument();
    expect(within(table).getAllByText("Sin inversiones")).toHaveLength(11);
  });

  it("muestra múltiples cauciones en el mismo mes sin agregar", () => {
    const secondArs: InvestmentSummaryDto = {
      ...arsInvestment,
      record: { ...arsInvestment.record, id: "inv-ars-2", capital: { minorUnits: "20000000", currencyCode: "ARS" } },
    };
    render(<InvestmentsTable months={annualMonths([arsInvestment, secondArs])} />);

    const table = within(screen.getByRole("table", { name: "Inversiones" }));
    expect(table.getByText("ARS 100000,00")).toBeInTheDocument();
    expect(table.getByText("ARS 200000,00")).toBeInTheDocument();
    expect(table.getAllByRole("rowheader", { name: /Enero.*2026/ })).toHaveLength(1);
  });

  it("conserva ARS/USD, rutas derivadas y acciones por fila", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment, usdInvestment])} />);

    const table = screen.getByRole("table", { name: "Inversiones" });
    const body = within(table);
    expect(body.getByText("ARS 100000,00")).toBeInTheDocument();
    expect(body.getByText("USD 2000,00")).toBeInTheDocument();
    expect(body.getAllByText("ARS")).toHaveLength(1);
    expect(body.getAllByText("USD")).toHaveLength(1);
    expect(body.getByText("25,50 %")).toBeInTheDocument();
    expect(body.getByText("5,00 %")).toBeInTheDocument();
    expect(body.getByText((content) => content.includes("Definitivo: no disponible") && content.includes("Provisional: ARS 365,00") && content.includes("PV-01"))).toBeInTheDocument();
    expect(within(table).getAllByRole("button", { name: "Editar" })).toHaveLength(2);
  });

  it("asocia el alta al mes de la fila y la edición a la inversión", () => {
    const onAdd = vi.fn();
    const onEdit = vi.fn();

    render(
      <InvestmentsTable
        months={annualMonths([arsInvestment])}
        onAdd={onAdd}
        onEdit={onEdit}
      />,
    );

    fireEvent.click(within(screen.getByRole("table", { name: "Inversiones" })).getAllByRole("button", { name: "Agregar caución" })[1]);
    expect(onAdd).toHaveBeenCalledWith("2026-02");
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(onEdit).toHaveBeenCalledWith(arsInvestment);
  });

  it("ofrece una sola alta por mes, también cuando el mes ya tiene cauciones", () => {
    const onAdd = vi.fn();
    const secondArs: InvestmentSummaryDto = {
      ...arsInvestment,
      record: { ...arsInvestment.record, id: "inv-ars-2" },
    };
    render(<InvestmentsTable months={annualMonths([arsInvestment, secondArs])} onAdd={onAdd} />);

    const addButtons = screen.getAllByRole("button", { name: "Agregar caución" });
    expect(addButtons).toHaveLength(12);
    fireEvent.click(addButtons[0]);
    expect(onAdd).toHaveBeenCalledWith("2026-01");
  });

  it("representa gastos, rendimientos y cobertura derivados", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment, usdInvestment])} />);

    const table = within(screen.getByRole("table", { name: "Inversiones" }));
    expect(table.getByText("ARS 5500,00")).toBeInTheDocument();
    expect(table.getByText("ARS 500,00")).toBeInTheDocument();
    expect(table.getByText("USD 0,00")).toBeInTheDocument();
    expect(table.getByText(/Provisional: ARS -100,00 \(PV-02/)).toBeInTheDocument();
    expect(table.getByText(/Déficit de: ARS 1500,00 \(PV-03/)).toBeInTheDocument();
    expect(table.getByText("Definitivo: Cubierto (disponible) · Provisional: Cubierto (disponible)")).toBeInTheDocument();
  });

  it("etiqueta PV-01 a PV-03 como provisionales y no reemplaza ausencias por cero", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment, usdInvestment])} />);

    const table = within(screen.getByRole("table", { name: "Inversiones" }));
    expect(table.getByText("Definitivo: no disponible · Provisional: ARS 365,00 (PV-01 · Provisional / demostración)")).toBeInTheDocument();
    expect(table.getByText("Definitivo: no disponible · Provisional: ARS -100,00 (PV-02 · Provisional / demostración)")).toBeInTheDocument();
    expect(table.getByText("Definitivo: no disponible · Provisional: Déficit de: ARS 1500,00 (PV-03 · Provisional / demostración)")).toBeInTheDocument();
    expect(table.getByText("Definitivo: USD 2,00 (disponible) · Provisional: USD 3,00 (disponible)")).toBeInTheDocument();
    expect(table.queryByText(/Definitivo: (ARS|USD) 0,00/)).toBeNull();
    expect(table.queryByText(/¡Sí cubre!/)).toBeNull();
    expect(table.queryByText(/Déficit: ARS/)).toBeNull();
  });

  it("no permite editar los resultados derivados", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment, usdInvestment])} />);

    const table = screen.getByRole("table", { name: "Inversiones" });
    expect(table.querySelectorAll("input, select, textarea, [contenteditable]")).toHaveLength(0);
    // Los únicos controles admitidos son los botones de la columna Acciones.
    expect(table.querySelectorAll("button").length).toBeGreaterThan(0);
    expect(table.querySelectorAll("td:not(:last-child) button, th button")).toHaveLength(0);
  });

  it("muestra estados de cobertura sin veredicto como estados diferenciados", () => {
    render(<InvestmentsTable months={annualMonths([noVerdictInvestment])} />);

    const table = within(screen.getByRole("table", { name: "Inversiones" }));
    expect(table.getByText("Definitivo: Monedas incompatibles · Provisional: Gastos en cero")).toBeInTheDocument();
    expect(table.queryByText(/Monedas incompatibles \(disponible\)/)).toBeNull();
    expect(table.queryByText(/Gastos en cero \(disponible\)/)).toBeNull();
  });

  it("aplica prioridad a error, carga y ejercicio vacío", () => {
    const view = render(<InvestmentsTable months={[]} loading error="sin conexión" />);
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar las inversiones: sin conexión");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText("No hay datos para el ejercicio seleccionado.")).not.toBeInTheDocument();

    view.rerender(<InvestmentsTable months={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Cargando inversiones…");
    expect(screen.queryByText("No hay datos para el ejercicio seleccionado.")).not.toBeInTheDocument();

    view.rerender(<InvestmentsTable months={[]} />);
    expect(screen.getByText("No hay datos para el ejercicio seleccionado.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
