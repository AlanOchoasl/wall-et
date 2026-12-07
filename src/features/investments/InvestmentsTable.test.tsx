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
    costs: { numeratorMinor: "50000", denominator: "1", roundedMinor: "50000", currencyCode: "ARS" },
    grossYield: { numeratorMinor: "36500", denominator: "1", roundedMinor: "36500", currencyCode: "ARS" },
    netYield: { numeratorMinor: "-10000", denominator: "1", roundedMinor: "-10000", currencyCode: "ARS" },
    coverage: { outcome: "deficit", amount: { numeratorMinor: "150000", denominator: "1", roundedMinor: "150000", currencyCode: "ARS" } },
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
    taxes: null,
    createdAt: "2026-02-01T00:00:00Z",
    updatedAt: "2026-02-01T00:00:00Z",
  },
  derived: {
    monthlyExpenses: { numeratorMinor: "10000", denominator: "1", roundedMinor: "10000", currencyCode: "USD" },
    costs: { numeratorMinor: "0", denominator: "1", roundedMinor: "0", currencyCode: "USD" },
    grossYield: { numeratorMinor: "300", denominator: "1", roundedMinor: "300", currencyCode: "USD" },
    netYield: { numeratorMinor: "150", denominator: "1", roundedMinor: "150", currencyCode: "USD" },
    coverage: { outcome: "covered" },
  },
};

function annualMonths(items: InvestmentSummaryDto[]): AnnualMonthSummaryDto[] {
  return Array.from({ length: 12 }, (_, index) => {
    const month = `2026-${String(index + 1).padStart(2, "0")}`;
    return { month, result: null, investments: items.filter((item) => item.record.month === month) };
  });
}

describe("InvestmentsTable", () => {
  it("mantiene la estructura de diez columnas en cada ejercicio", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment])} />);

    const headers = within(screen.getByRole("table", { name: "Inversiones" }))
      .getAllByRole("columnheader")
      .map((header) => header.textContent);

    expect(headers).toEqual([
      "Mes",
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
    expect(within(table).getByRole("rowheader", { name: /^Enero/ })).toBeInTheDocument();
    expect(within(table).getAllByText("Sin inversiones")).toHaveLength(11);
  });

  it("muestra múltiples cauciones en el mismo mes sin agregar", () => {
    const secondArs: InvestmentSummaryDto = {
      ...arsInvestment,
      record: { ...arsInvestment.record, id: "inv-ars-2", capital: { minorUnits: "20000000", currencyCode: "ARS" } },
    };
    render(<InvestmentsTable months={annualMonths([arsInvestment, secondArs])} />);

    const table = within(screen.getByRole("table", { name: "Inversiones" }));
    expect(table.getByText("$100.000,00")).toBeInTheDocument();
    expect(table.getByText("$200.000,00")).toBeInTheDocument();
    expect(table.getAllByRole("rowheader", { name: /^Enero/ })).toHaveLength(1);
  });

  it("conserva ARS/USD, resultados y acciones por fila", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment, usdInvestment])} />);

    const table = screen.getByRole("table", { name: "Inversiones" });
    const body = within(table);
    expect(body.getByText("$100.000,00")).toBeInTheDocument();
    expect(body.getByText("US$ 2.000,00")).toBeInTheDocument();
    expect(body.getByText("25,50 %")).toBeInTheDocument();
    expect(body.getByText("5,00 %")).toBeInTheDocument();
    expect(body.getByText("$365,00")).toBeInTheDocument();
    expect(within(table).getAllByRole("button", { name: "Editar" })).toHaveLength(2);
  });

  it("asocia el alta al mes de la fila y la edición y la eliminación a la inversión", () => {
    const onAdd = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <InvestmentsTable
        months={annualMonths([arsInvestment])}
        onAdd={onAdd}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    fireEvent.click(within(screen.getByRole("table", { name: "Inversiones" })).getAllByRole("button", { name: "Agregar caución" })[0]);
    expect(onAdd).toHaveBeenCalledWith("2026-02");
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(onEdit).toHaveBeenCalledWith(arsInvestment);
    fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(onDelete).toHaveBeenCalledWith(arsInvestment);
  });

  it("ofrece el alta solo en los meses vacíos y la eliminación en cada caución", () => {
    const secondArs: InvestmentSummaryDto = {
      ...arsInvestment,
      record: { ...arsInvestment.record, id: "inv-ars-2" },
    };
    render(<InvestmentsTable months={annualMonths([arsInvestment, secondArs])} />);

    expect(screen.getAllByRole("button", { name: "Agregar caución" })).toHaveLength(11);
    expect(screen.getAllByRole("button", { name: "Eliminar" })).toHaveLength(2);
  });

  it("representa gastos, rendimientos y cobertura derivados", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment, usdInvestment])} />);

    const table = within(screen.getByRole("table", { name: "Inversiones" }));
    expect(table.getByText("$5.500,00")).toBeInTheDocument();
    expect(table.getByText("(ajustada)").parentElement).toHaveTextContent("$500,00(ajustada)");
    expect(table.getByText("US$ 0,00")).toBeInTheDocument();
    expect(table.getByText("-$100,00")).toBeInTheDocument();
    expect(table.getByText("Déficit de: $1.500,00")).toBeInTheDocument();
    expect(table.getByText("Cubierto")).toBeInTheDocument();
  });

  it("muestra un solo resultado por columna", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment, usdInvestment])} />);

    expect(screen.queryByText(/definitivo|provisional|no disponible/i)).toBeNull();
  });

  it("no permite editar los resultados derivados", () => {
    render(<InvestmentsTable months={annualMonths([arsInvestment, usdInvestment])} />);

    const table = screen.getByRole("table", { name: "Inversiones" });
    expect(table.querySelectorAll("input, select, textarea, [contenteditable]")).toHaveLength(0);
    // Los únicos controles admitidos son los botones de la columna Acciones.
    expect(table.querySelectorAll("button").length).toBeGreaterThan(0);
    expect(table.querySelectorAll("td:not(:last-child) button, th button")).toHaveLength(0);
  });

  it.each([
    ["incompatible_currencies", "Monedas incompatibles"],
    ["zero_expenses", "Gastos en cero"],
  ] as const)("muestra la cobertura %s sin veredicto", (outcome, text) => {
    const investment: InvestmentSummaryDto = {
      ...usdInvestment,
      derived: { ...usdInvestment.derived, coverage: { outcome } },
    };
    render(<InvestmentsTable months={annualMonths([investment])} />);

    expect(screen.getByText(text)).toBeInTheDocument();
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
