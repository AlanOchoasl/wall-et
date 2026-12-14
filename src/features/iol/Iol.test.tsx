import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { iolBalances, iolConnect, iolDisconnect, iolRepoRates, iolStatus } from "../../shared/api";
import { IolBalance } from "./IolBalance";
import { MarketRates } from "./MarketRates";

vi.mock("../../shared/sound", () => ({ playSound: vi.fn() }));
vi.mock("../../shared/api", () => ({
  getIolRateAlert: vi.fn(() => Promise.resolve({ enabled: false, threshold: "" })),
  iolBalances: vi.fn(),
  iolConnect: vi.fn(),
  iolDisconnect: vi.fn(),
  iolRepoRates: vi.fn(),
  iolStatus: vi.fn(),
}));

const exact = (roundedMinor: string, currencyCode: "ARS" | "USD") => ({
  numeratorMinor: roundedMinor,
  denominator: "1",
  roundedMinor,
  currencyCode,
});

const balances = {
  ars: { available: exact("123456790", "ARS"), availableLater: [], committed: null, total: null },
  usd: { available: exact("15050", "USD"), availableLater: [], committed: null, total: null },
};

describe("InvertirOnline (D-055)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(iolStatus).mockResolvedValue({ connected: false, remembered: false });
    vi.mocked(iolBalances).mockResolvedValue(balances);
  });

  it("sin conexión invita a conectar y no pide datos", async () => {
    render(<IolBalance refreshToken={0} />);

    expect(await screen.findByText("Conectá tu cuenta para ver tu saldo disponible.")).toBeInTheDocument();
    expect(iolBalances).not.toHaveBeenCalled();
  });

  it("conecta, borra la contraseña del formulario y muestra el saldo", async () => {
    vi.mocked(iolConnect).mockResolvedValue({ connected: true, remembered: true });
    const user = userEvent.setup();
    render(<IolBalance refreshToken={0} />);

    await user.click(await screen.findByRole("button", { name: "Conectar" }));
    expect(screen.getByText(/no puede operar ni mover dinero/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Usuario o email"), "usuario");
    await user.type(screen.getByLabelText("Contraseña"), "clave");
    await user.click(screen.getByLabelText(/Recordar en este equipo/));
    vi.mocked(iolStatus).mockResolvedValue({ connected: true, remembered: true });
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Conectar" }));

    expect(iolConnect).toHaveBeenCalledWith("usuario", "clave", true);
    expect(await screen.findByText("$1.234.567,90")).toBeInTheDocument();
    expect(screen.getByText("US$ 150,50")).toBeInTheDocument();
    expect(screen.queryByLabelText("Contraseña")).not.toBeInTheDocument();
  });

  it("muestra el rechazo en la contraseña y la vacía", async () => {
    vi.mocked(iolConnect).mockRejectedValue({
      code: "iol_auth",
      message: "InvertirOnline rechazó el usuario o la contraseña.",
      field: "password",
    });
    const user = userEvent.setup();
    render(<IolBalance refreshToken={0} />);

    await user.click(await screen.findByRole("button", { name: "Conectar" }));
    await user.type(screen.getByLabelText("Usuario o email"), "usuario");
    await user.type(screen.getByLabelText("Contraseña"), "mala");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Conectar" }));

    expect(await screen.findByText("InvertirOnline rechazó el usuario o la contraseña.")).toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña")).toHaveValue("");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("aria-invalid", "true");
  });

  it("con credenciales guardadas carga el saldo y permite desconectar", async () => {
    vi.mocked(iolStatus).mockResolvedValue({ connected: false, remembered: true });
    vi.mocked(iolDisconnect).mockResolvedValue({ connected: false, remembered: false });
    const user = userEvent.setup();
    render(<IolBalance refreshToken={0} />);

    expect(await screen.findByText("$1.234.567,90")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Desconectar" }));

    expect(iolDisconnect).toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: "Conectar" })).toBeInTheDocument();
  });

  it("sin red conserva la conexión y avisa", async () => {
    vi.mocked(iolStatus).mockResolvedValue({ connected: true, remembered: false });
    vi.mocked(iolBalances).mockRejectedValue({
      code: "iol_network",
      message: "No se pudo conectar con InvertirOnline. Revisá tu conexión.",
    });
    render(<IolBalance refreshToken={0} />);

    expect(await screen.findByText("No se pudo conectar con InvertirOnline. Revisá tu conexión.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Actualizar saldo" })).toBeInTheDocument();
  });

  it("las tasas de mercado completan TNA y plazo", async () => {
    vi.mocked(iolStatus).mockResolvedValue({ connected: true, remembered: false });
    vi.mocked(iolRepoRates).mockResolvedValue([
      { termDays: 1, dueDate: "2026-12-15", lenderRate: "32,13", borrowerRate: "31,50" },
      { termDays: 7, dueDate: "2026-12-21", lenderRate: null, borrowerRate: null },
    ]);
    const onPick = vi.fn();
    const user = userEvent.setup();
    render(<MarketRates currency="USD" onPick={onPick} />);

    await user.click(await screen.findByRole("button", { name: "Usar 31,50 % a 1 días (tomador)" }));

    expect(iolRepoRates).toHaveBeenCalledWith("USD");
    expect(onPick).toHaveBeenCalledWith("31,50", "1");
    expect(screen.getByRole("row", { name: /7 días/ })).toHaveTextContent("21/12——");
  });

  it("sin conexión las tasas solo invitan a conectar", async () => {
    render(<MarketRates currency="ARS" onPick={vi.fn()} />);

    expect(await screen.findByText("Conectá InvertirOnline en Inicio para ver las tasas de hoy.")).toBeInTheDocument();
    await waitFor(() => expect(iolRepoRates).not.toHaveBeenCalled());
  });
});
