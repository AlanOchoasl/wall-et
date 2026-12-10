import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createDebitCard,
  type DebitCardDto,
  deleteDebitCard,
  listDebitCards,
  updateDebitCard,
} from "../../shared/api";
import { DebitCards } from "./DebitCards";

vi.mock("../../shared/sound", () => ({ playSound: vi.fn() }));
vi.mock("../../shared/api", () => ({
  createDebitCard: vi.fn(),
  deleteDebitCard: vi.fn(),
  listDebitCards: vi.fn(),
  updateDebitCard: vi.fn(),
}));

const brubank: DebitCardDto = {
  id: "1",
  issuer: "Brubank",
  lastFour: "4253",
  network: "visa",
  expiry: "09/27",
  expired: false,
  alias: "mi.alias.bru",
  cbu: "1430001713000000000123",
  color: "violet",
};

describe("DebitCards (D-051)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listDebitCards).mockResolvedValue([brubank]);
  });

  it("muestra la tarjeta con el número oculto salvo los últimos 4", async () => {
    render(<DebitCards />);
    const card = await screen.findByRole("listitem", { name: "Brubank terminada en 4253" });

    expect(within(card).getByText("•••• •••• •••• 4253")).toBeInTheDocument();
    expect(within(card).getByText("Vence 09/27")).toBeInTheDocument();
    expect(within(card).getByText("VISA")).toBeInTheDocument();
    expect(within(card).queryByText("Vencida ·")).not.toBeInTheDocument();
  });

  it("copia el alias y el CBU", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<DebitCards />);

    await user.click(await screen.findByRole("button", { name: "Copiar Alias" }));
    expect(writeText).toHaveBeenLastCalledWith("mi.alias.bru");
    expect(screen.getByRole("button", { name: "Copiar Alias" })).toHaveAttribute("title", "Copiado");

    await user.click(screen.getByRole("button", { name: "Copiar CBU/CVU" }));
    expect(writeText).toHaveBeenLastCalledWith("1430001713000000000123");
  });

  it("carga una tarjeta con el color sugerido para el banco", async () => {
    vi.mocked(listDebitCards).mockResolvedValue([]);
    vi.mocked(createDebitCard).mockResolvedValue(brubank);
    const user = userEvent.setup();
    render(<DebitCards />);

    expect(await screen.findByText("Todavía no cargaste tarjetas.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Agregar tarjeta" }));
    await user.type(screen.getByLabelText("Empresa"), "Ualá");
    await user.type(screen.getByLabelText("Últimos 4 números"), "0042");
    await user.selectOptions(screen.getByLabelText("Red"), "mastercard");
    await user.type(screen.getByLabelText("Vencimiento"), "01/28");
    await user.type(screen.getByLabelText("CBU / CVU (opcional)"), "0000003100012345678901");
    expect(screen.getByRole("radio", { name: "Azul" })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(createDebitCard).toHaveBeenCalledWith({
      issuer: "Ualá",
      lastFour: "0042",
      network: "mastercard",
      expiry: "01/28",
      alias: null,
      cbu: "0000003100012345678901",
      color: "blue",
    });
    await waitFor(() => expect(listDebitCards).toHaveBeenCalledTimes(2));
  });

  it("muestra en su campo el error del backend y conserva lo cargado", async () => {
    vi.mocked(updateDebitCard).mockRejectedValue({
      code: "validation",
      message: "Usá el formato MM/AA, por ejemplo 09/27.",
      field: "expiry",
    });
    const user = userEvent.setup();
    render(<DebitCards />);

    await user.click(await screen.findByRole("button", { name: "Editar Brubank terminada en 4253" }));
    expect(screen.getByRole("radio", { name: "Violeta" })).toBeChecked();
    await user.clear(screen.getByLabelText("Vencimiento"));
    await user.type(screen.getByLabelText("Vencimiento"), "13/27");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Usá el formato MM/AA, por ejemplo 09/27.")).toBeInTheDocument();
    expect(screen.getByLabelText("Vencimiento")).toHaveValue("13/27");
    expect(updateDebitCard).toHaveBeenCalledWith("1", expect.objectContaining({ expiry: "13/27" }));
  });

  it("elimina una tarjeta solo después de confirmar", async () => {
    vi.mocked(deleteDebitCard).mockResolvedValue(null);
    const user = userEvent.setup();
    render(<DebitCards />);

    await user.click(await screen.findByRole("button", { name: "Eliminar Brubank terminada en 4253" }));
    expect(screen.getByText(/terminada en 4253. Esta acción no se puede deshacer/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(deleteDebitCard).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Eliminar Brubank terminada en 4253" }));
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(deleteDebitCard).toHaveBeenCalledWith("1");
  });

  it("marca las tarjetas vencidas", async () => {
    vi.mocked(listDebitCards).mockResolvedValue([{ ...brubank, expired: true, alias: null }]);
    render(<DebitCards />);

    expect(await screen.findByText("Vencida ·")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copiar Alias" })).not.toBeInTheDocument();
  });
});
