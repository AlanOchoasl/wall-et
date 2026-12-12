import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createMovement,
  type DebitCardDto,
  deleteMovement,
  getMovementsMonth,
  listDebitCards,
  type MovementMonthDto,
  updateMovement,
} from "../../shared/api";
import { LatestMovements } from "./LatestMovements";
import { MovementsScreen } from "./MovementsScreen";

vi.mock("../../shared/sound", () => ({ playSound: vi.fn() }));
vi.mock("../investments/formatInvestmentDisplay", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  currentMonthCode: () => "2026-12",
}));
vi.mock("./formatMovement", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  todayCode: () => "2026-12-10",
}));
vi.mock("../../shared/api", () => ({
  createMovement: vi.fn(),
  deleteMovement: vi.fn(),
  getMovementsMonth: vi.fn(),
  listDebitCards: vi.fn(),
  updateMovement: vi.fn(),
}));

const ars = (minorUnits: string) => ({ minorUnits, currencyCode: "ARS" as const });
const usd = (minorUnits: string) => ({ minorUnits, currencyCode: "USD" as const });
const exact = (roundedMinor: string) => ({
  numeratorMinor: roundedMinor,
  denominator: "1",
  roundedMinor,
  currencyCode: "ARS" as const,
});

const lemon: DebitCardDto = {
  id: "c1",
  issuer: "Lemon",
  lastFour: "7310",
  network: "visa",
  expiry: "05/30",
  expired: false,
  alias: null,
  cbu: null,
  color: "green",
};

const december: MovementMonthDto = {
  month: "2026-12",
  movements: [
    {
      id: "m1",
      kind: "income",
      amount: ars("4500000"),
      date: "2026-12-10",
      category: "Ventas",
      description: "Alfombra de tufting",
      cardId: "c1",
    },
    {
      id: "m2",
      kind: "expense",
      amount: ars("350050"),
      date: "2026-12-10",
      category: "Salidas",
      description: null,
      cardId: null,
    },
    {
      id: "m3",
      kind: "expense",
      amount: ars("1200000"),
      date: "2026-12-03",
      category: "Ropa",
      description: "Zapatillas",
      cardId: "c1",
    },
  ],
  totals: {
    ars: { income: ars("4500000"), expense: ars("1550050") },
    usd: { income: usd("0"), expense: usd("0") },
  },
  result: { investments: exact("2000000"), services: exact("2421483"), total: exact("2528467") },
  cards: [{ cardId: "c1", flows: { ars: { income: ars("4500000"), expense: ars("1200000") }, usd: { income: usd("0"), expense: usd("0") } } }],
  categories: ["Ropa", "Salidas", "Ventas"],
};

describe("Movimientos (D-052)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMovementsMonth).mockResolvedValue(december);
    vi.mocked(listDebitCards).mockResolvedValue([lemon]);
  });

  it("resume el mes y agrupa los movimientos por día", async () => {
    render(<MovementsScreen />);

    expect(await screen.findByText("+$25.284,67")).toBeInTheDocument();
    expect(screen.getByText("Ingresos extra").parentElement).toHaveTextContent("$45.000,00");
    expect(screen.getByText("Gastos extra").parentElement).toHaveTextContent("$15.500,50");
    expect(screen.getByText(/Cauciones \+\$20\.000,00 · Mi parte de servicios \$24\.214,83/)).toBeInTheDocument();

    const today = screen.getByRole("region", { name: "Jueves 10 de diciembre" });
    expect(within(today).getByRole("listitem", { name: "Alfombra de tufting: +$45.000,00" })).toHaveTextContent(
      "Ventas · Lemon •• 7310",
    );
    expect(within(today).getByRole("listitem", { name: "Salidas: −$3.500,50" })).toHaveTextContent("Efectivo / sin tarjeta");
    expect(screen.getByRole("region", { name: "Jueves 3 de diciembre" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Por tarjeta" })).toHaveTextContent("Lemon •• 7310Entró $45.000,00 · Salió $12.000,00");
  });

  it("cambia de mes", async () => {
    render(<MovementsScreen />);
    await screen.findByText("+$25.284,67");

    vi.mocked(getMovementsMonth).mockResolvedValue({ ...december, month: "2026-11", movements: [], cards: [] });
    fireEvent.change(screen.getByLabelText("Mes"), { target: { value: "2026-11" } });

    expect(await screen.findByText("No hay movimientos en noviembre de 2026.")).toBeInTheDocument();
    expect(getMovementsMonth).toHaveBeenLastCalledWith("2026-11", []);
  });

  it("registra un ingreso con tarjeta y recarga", async () => {
    vi.mocked(createMovement).mockResolvedValue(december.movements[0]);
    const user = userEvent.setup();
    render(<MovementsScreen />);
    await screen.findByText("+$25.284,67");

    await user.click(screen.getByRole("button", { name: "Nuevo movimiento" }));
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-10");
    expect(screen.getByRole("button", { name: "Gasto" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Ingreso" }));
    await user.type(screen.getByLabelText("Monto"), "5000");
    await user.type(screen.getByLabelText("Categoría (opcional)"), "Regalos");
    await user.selectOptions(screen.getByLabelText("Tarjeta"), "c1");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(createMovement).toHaveBeenCalledWith({
      kind: "income",
      amount: "5000",
      currencyCode: "ARS",
      date: "2026-12-10",
      category: "Regalos",
      description: null,
      cardId: "c1",
    });
    await waitFor(() => expect(getMovementsMonth).toHaveBeenCalledTimes(2));
  });

  it("edita con el importe guardado y muestra el error en su campo", async () => {
    vi.mocked(updateMovement).mockRejectedValue({ code: "validation", message: "El monto debe ser mayor que cero.", field: "amount" });
    const user = userEvent.setup();
    render(<MovementsScreen />);

    await user.click(await screen.findByRole("button", { name: "Editar Salidas" }));
    expect(screen.getByLabelText("Monto")).toHaveValue("3500,50");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("El monto debe ser mayor que cero.")).toBeInTheDocument();
    expect(updateMovement).toHaveBeenCalledWith("m2", expect.objectContaining({ amount: "3500,50", kind: "expense" }));
  });

  it("oculta un movimiento para simular el mes y lo vuelve a mostrar", async () => {
    const user = userEvent.setup();
    render(<MovementsScreen />);
    await screen.findByText("+$25.284,67");
    expect(getMovementsMonth).toHaveBeenLastCalledWith("2026-12", []);

    vi.mocked(getMovementsMonth).mockResolvedValue({ ...december, result: { ...december.result, total: exact("2878517") } });
    await user.click(screen.getByRole("button", { name: "Ocultar Zapatillas" }));

    expect(getMovementsMonth).toHaveBeenLastCalledWith("2026-12", ["m3"]);
    expect(await screen.findByText("+$28.785,17")).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "Zapatillas: −$12.000,00" })).toHaveAttribute("data-hidden", "true");
    expect(screen.getByRole("button", { name: "Mostrar Zapatillas" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("1 movimiento oculto: el resumen es una simulación.");

    await user.click(screen.getByRole("button", { name: "Mostrar todos" }));
    expect(getMovementsMonth).toHaveBeenLastCalledWith("2026-12", []);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "Zapatillas: −$12.000,00" })).not.toHaveAttribute("data-hidden");
  });

  it("elimina solo después de confirmar", async () => {
    vi.mocked(deleteMovement).mockResolvedValue(null);
    const user = userEvent.setup();
    render(<MovementsScreen />);

    await user.click(await screen.findByRole("button", { name: "Eliminar Zapatillas" }));
    expect(screen.getByText('Se eliminará "Zapatillas" por −$12.000,00. Esta acción no se puede deshacer.')).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(deleteMovement).toHaveBeenCalledWith("m3");
  });

  it("Inicio muestra los últimos del mes y filtra por tarjeta", async () => {
    const user = userEvent.setup();
    const onViewAll = vi.fn();
    render(<LatestMovements refreshToken={0} onViewAll={onViewAll} />);

    expect(await screen.findByRole("listitem", { name: "Salidas: −$3.500,50" })).toBeInTheDocument();
    expect(getMovementsMonth).toHaveBeenCalledWith("2026-12");
    expect(screen.queryByRole("button", { name: /Editar/ })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filtrar por tarjeta"), "c1");
    expect(screen.queryByRole("listitem", { name: "Salidas: −$3.500,50" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);

    await user.selectOptions(screen.getByLabelText("Filtrar por tarjeta"), "Efectivo / sin tarjeta");
    expect(screen.getByRole("listitem", { name: "Salidas: −$3.500,50" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Ver todos" }));
    expect(onViewAll).toHaveBeenCalled();
  });
});
