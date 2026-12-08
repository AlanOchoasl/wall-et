import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { splitExpenses, type ExpenseSplitDto } from "../../shared/api";
import { CommandError } from "../../shared/commands";
import { SplitScreen } from "./SplitScreen";

vi.mock("../../shared/api", () => ({ splitExpenses: vi.fn() }));

const mockedSplit = vi.mocked(splitExpenses);
const money = (minorUnits: string) => ({ minorUnits, currencyCode: "ARS" as const });
const exact = (value: string) => ({
  numeratorMinor: value,
  denominator: "1",
  roundedMinor: value,
  currencyCode: "ARS" as const,
});

const result: ExpenseSplitDto = {
  participants: [
    {
      name: "Ana",
      concept: "Bebidas",
      amount: "30000,00",
      paid: money("3000000"),
      balance: exact("1500000"),
      position: "creditor",
    },
    {
      name: "Beto",
      concept: null,
      amount: "0,00",
      paid: money("0"),
      balance: exact("-1500000"),
      position: "debtor",
    },
  ],
  total: money("3000000"),
  share: exact("1500000"),
  transfers: [{ from: "Beto", to: "Ana", amount: money("1500000") }],
};
const ana = { name: "Ana", amount: "30000,00", concept: "Bebidas" };
const beto = { name: "Beto", amount: "0,00", concept: null };

async function renderWithResult() {
  const user = userEvent.setup();
  render(<SplitScreen />);
  await user.type(screen.getByLabelText("Persona"), "Ana");
  await user.type(screen.getByLabelText("Monto ARS"), "30000");
  await user.type(screen.getByLabelText("Concepto"), "Bebidas");
  await user.click(screen.getByRole("button", { name: "+ Agregar" }));
  await screen.findByText("2 registrados");
  return user;
}

describe("SplitScreen", () => {
  beforeEach(() => {
    mockedSplit.mockReset();
    mockedSplit.mockResolvedValue(result);
  });

  it("empieza vacía y sin consultar al backend", () => {
    render(<SplitScreen />);

    expect(screen.getByText("Todavía no agregaste a nadie.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vaciar" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Copiar WhatsApp" })).not.toBeInTheDocument();
    expect(mockedSplit).not.toHaveBeenCalled();
  });

  it("agrega un pago, muestra el reparto y limpia el formulario", async () => {
    await renderWithResult();

    expect(mockedSplit).toHaveBeenCalledWith([{ name: "Ana", amount: "30000", concept: "Bebidas" }]);
    expect(screen.getByText("+$15.000,00 · a favor")).toBeInTheDocument();
    expect(screen.getByText("-$15.000,00 · a pagar")).toBeInTheDocument();
    const transfers = within(screen.getByRole("region", { name: "Transferencias mínimas" }));
    expect(transfers.getByRole("listitem")).toHaveTextContent("Beto → Ana$15.000,00");
    expect(screen.getByLabelText("Persona")).toHaveValue("");
    expect(screen.getByLabelText("Persona")).toHaveFocus();
  });

  it("edita una fila y bloquea eliminar mientras tanto", async () => {
    const user = await renderWithResult();

    await user.click(screen.getByRole("button", { name: "Editar a Beto" }));
    expect(screen.getByLabelText("Monto ARS")).toHaveValue("0,00");
    expect(screen.getByRole("button", { name: "Eliminar a Ana" })).toBeDisabled();
    await user.clear(screen.getByLabelText("Monto ARS"));
    await user.type(screen.getByLabelText("Monto ARS"), "500");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(mockedSplit).toHaveBeenLastCalledWith([ana, { name: "Beto", amount: "500", concept: "" }]);
    expect(await screen.findByRole("button", { name: "+ Agregar" })).toBeInTheDocument();
  });

  it("cancelar la edición no cambia nada", async () => {
    const user = await renderWithResult();

    await user.click(screen.getByRole("button", { name: "Editar a Ana" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.getByLabelText("Persona")).toHaveValue("");
    expect(mockedSplit).toHaveBeenCalledTimes(1);
  });

  it("elimina a una persona y recalcula con el resto", async () => {
    const user = await renderWithResult();

    await user.click(screen.getByRole("button", { name: "Eliminar a Ana" }));

    expect(mockedSplit).toHaveBeenLastCalledWith([beto]);
  });

  it("muestra el error en su campo y conserva lo escrito", async () => {
    const user = userEvent.setup();
    mockedSplit.mockRejectedValue(
      new CommandError({ code: "validation", message: "Monto inválido.", field: "amount" }),
    );
    render(<SplitScreen />);

    await user.type(screen.getByLabelText("Persona"), "Ana");
    await user.type(screen.getByLabelText("Monto ARS"), "15.000");
    await user.click(screen.getByRole("button", { name: "+ Agregar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Monto inválido.");
    expect(screen.getByLabelText("Monto ARS")).toBeInvalid();
    expect(screen.getByLabelText("Persona")).toHaveValue("Ana");
  });

  it("vacía solo después de confirmar", async () => {
    const user = await renderWithResult();

    await user.click(screen.getByRole("button", { name: "Vaciar" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(screen.getByText("2 registrados")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: /Eliminar/ }));

    expect(screen.getByText("0 registrados")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("copia el resumen para pegar en un chat", async () => {
    const user = await renderWithResult();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();

    await user.click(screen.getByRole("button", { name: "Copiar WhatsApp" }));

    await waitFor(() => expect(screen.getByText(/Resumen copiado/)).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith(
      [
        "*División de gastos*",
        "Total: $30.000,00 entre 2 personas",
        "Cuota: $15.000,00 c/u",
        "",
        "*Pagos*",
        "Ana: $30.000,00 (Bebidas)",
        "Beto: $0,00",
        "",
        "*Transferencias*",
        "Beto → Ana: $15.000,00",
      ].join("\n"),
    );

    writeText.mockRejectedValue(new Error("sin permiso"));
    await user.click(screen.getByRole("button", { name: "Copiar WhatsApp" }));
    expect(await screen.findByText("No se pudo copiar el resumen.")).toBeInTheDocument();
  });
});
