import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ServiceRecordDto } from "../../shared/api";
import { ActiveServicesTable } from "./ActiveServicesTable";

const arsService: ServiceRecordDto = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Luz",
  totalCost: { minorUnits: "10000", currencyCode: "ARS" },
  myShare: {
    numeratorMinor: "10000",
    denominator: "3",
    roundedMinor: "3333",
    currencyCode: "ARS",
  },
  sharedPeopleCount: 3,
  notes: null,
  category: null,
  billingDay: null,
  cardLastFour: null,
  status: "active",
  createdAt: "2026-11-23T12:00:00.000Z",
  updatedAt: "2026-11-23T12:00:00.000Z",
};

const usdService: ServiceRecordDto = {
  id: "00000000-0000-4000-8000-000000000002",
  name: "Netflix",
  totalCost: { minorUnits: "2000", currencyCode: "USD" },
  myShare: {
    numeratorMinor: "2000",
    denominator: "1",
    roundedMinor: "2000",
    currencyCode: "USD",
  },
  sharedPeopleCount: 2,
  notes: "familiar",
  category: null,
  billingDay: null,
  cardLastFour: null,
  status: "active",
  createdAt: "2026-11-23T12:00:00.000Z",
  updatedAt: "2026-11-23T12:00:00.000Z",
};

describe("ActiveServicesTable", () => {
  it("muestra los encabezados con semántica de columna", () => {
    render(
      <ActiveServicesTable
        services={[arsService]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        freezingId={null}
        onFreeze={vi.fn()}
      />,
    );

    const table = screen.getByRole("table", { name: "Servicios activos" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);

    expect(headers).toEqual([
      "Nombre",
      "Categoría",
      "Cobro",
      "Medio de pago",
      "Personas",
      "Costo total",
      "Mi parte",
      "Notas",
      "Acciones",
    ]);
  });

  it("muestra una fila por servicio", () => {
    render(
      <ActiveServicesTable
        services={[arsService, usdService]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        freezingId={null}
        onFreeze={vi.fn()}
      />,
    );

    const rows = within(screen.getByRole("table")).getAllByRole("row");

    expect(rows).toHaveLength(3);
    expect(screen.getByRole("rowheader", { name: "Luz" })).toBeInTheDocument();
    expect(
      screen.getByRole("rowheader", { name: "Netflix" }),
    ).toBeInTheDocument();
  });

  it("muestra importes, personas, mi parte y notas, sin moneda ni estado", () => {
    render(
      <ActiveServicesTable
        services={[arsService, usdService]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        freezingId={null}
        onFreeze={vi.fn()}
      />,
    );

    expect(screen.queryByText("ARS")).not.toBeInTheDocument();
    expect(screen.getByText("$100,00")).toBeInTheDocument();
    expect(screen.getByText("$33,33")).toBeInTheDocument();
    expect(screen.getAllByText("US$ 20,00")).toHaveLength(2);
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("familiar")).toBeInTheDocument();
    expect(screen.queryByText("Activo")).not.toBeInTheDocument();
  });

  it("asocia la acción Editar con el servicio de cada fila", () => {
    const onEdit = vi.fn();

    render(
      <ActiveServicesTable
        services={[arsService, usdService]}
        onEdit={onEdit}
        onDelete={vi.fn()}
        freezingId={null}
        onFreeze={vi.fn()}
      />,
    );

    const editButtons = screen.getAllByRole("button", { name: /^Editar / });
    expect(editButtons).toHaveLength(2);
    expect(editButtons[0]).toHaveAccessibleName("Editar Luz");
    expect(editButtons[1]).toHaveAccessibleName("Editar Netflix");

    fireEvent.click(editButtons[1]);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(usdService);
  });

  it("asocia la acción Eliminar con el servicio de cada fila", () => {
    const onDelete = vi.fn();

    render(
      <ActiveServicesTable
        services={[arsService, usdService]}
        onEdit={vi.fn()}
        onDelete={onDelete}
        freezingId={null}
        onFreeze={vi.fn()}
      />,
    );

    const deleteButtons = screen.getAllByRole("button", { name: /^Eliminar / });
    expect(deleteButtons).toHaveLength(2);
    expect(deleteButtons[0]).toHaveAccessibleName("Eliminar Luz");
    expect(deleteButtons[1]).toHaveAccessibleName("Eliminar Netflix");

    fireEvent.click(deleteButtons[1]);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(usdService);
  });

  it("no muestra acciones de reactivación", () => {
    render(
      <ActiveServicesTable
        services={[arsService]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        freezingId={null}
        onFreeze={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: /reactivar/i }),
    ).not.toBeInTheDocument();
  });

  it("asocia la acción Congelar con su fila e ignora el segundo clic de un doble clic", () => {
    const onFreeze = vi.fn();

    render(
      <ActiveServicesTable
        services={[arsService, usdService]}
        freezingId={null}
        onEdit={vi.fn()}
        onFreeze={onFreeze}
        onDelete={vi.fn()}
      />,
    );

    const button = screen.getByRole("button", { name: "Congelar Netflix" });
    fireEvent.click(button, { detail: 1 });
    fireEvent.click(button, { detail: 2 });

    expect(onFreeze).toHaveBeenCalledTimes(1);
    expect(onFreeze).toHaveBeenCalledWith(usdService);
  });

  it("bloquea las acciones mientras se congela un servicio", () => {
    render(
      <ActiveServicesTable
        services={[arsService, usdService]}
        freezingId={arsService.id}
        onEdit={vi.fn()}
        onFreeze={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Congelar Luz" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
    }
  });

  it("muestra categoría, día de cobro y tarjeta, o un guion", () => {
    render(
      <ActiveServicesTable
        services={[
          { ...arsService, category: "Hogar", billingDay: 20, cardLastFour: "0982" },
          { ...usdService, category: null, billingDay: null, cardLastFour: null },
        ]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        freezingId={null}
        onFreeze={vi.fn()}
      />,
    );

    const cells = screen
      .getAllByRole("row")
      .map((row) => [...row.children].slice(1, 4).map((cell) => cell.textContent));
    expect(cells).toEqual([
      ["Categoría", "Cobro", "Medio de pago"],
      ["Hogar", "Día 20", "****0982"],
      ["—", "—", "—"],
    ]);
  });
});
