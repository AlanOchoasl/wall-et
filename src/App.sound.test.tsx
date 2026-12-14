import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import { getAppStatus, setSoundEnabled } from "./shared/api";
import { playSound, setSoundOutput } from "./shared/sound";

vi.mock("./features/iol/IolBalance", () => ({ IolBalance: () => null }));
vi.mock("./features/iol/MarketRates", () => ({ MarketRates: () => null }));
vi.mock("./features/iol/PortfolioScreen", () => ({ PortfolioScreen: () => null }));
vi.mock("./features/iol/RateAlertWatcher", () => ({ RateAlertWatcher: () => null }));
vi.mock("./features/iol/RepoActivities", () => ({ RepoActivities: () => null }));
vi.mock("./features/movements/LatestMovements", () => ({ LatestMovements: () => null }));
vi.mock("./features/movements/MovementsScreen", () => ({ MovementsScreen: () => null }));
vi.mock("./features/cards/DebitCards", () => ({ DebitCards: () => null }));
vi.mock("./shared/api", async () => ({
  ...(await vi.importActual<typeof import("./shared/api")>("./shared/api")),
  getAppStatus: vi.fn(),
  setSoundEnabled: vi.fn(),
}));
vi.mock("./shared/sound", () => ({ playSound: vi.fn(), setSoundOutput: vi.fn() }));
vi.mock("./features/services/ServicesScreen", () => ({ ServicesScreen: () => null }));
vi.mock("./features/investments/CaucionesScreen", () => ({ CaucionesScreen: () => null }));

const mockedSetSoundEnabled = vi.mocked(setSoundEnabled);
const mockedPlaySound = vi.mocked(playSound);

describe("sonidos (D-048)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAppStatus).mockReturnValue(new Promise(() => {}));
    mockedSetSoundEnabled.mockImplementation(async (enabled) => enabled);
  });

  it("suena al abrir y cerrar el menú y al cambiar de sección", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);

    await user.click(screen.getByRole("button", { name: "Expandir menú" }));
    await user.click(screen.getByRole("button", { name: "Contraer menú" }));
    await user.click(screen.getByRole("button", { name: "Dividir gastos" }));
    await user.click(screen.getByRole("button", { name: "Dividir gastos" }));

    expect(mockedPlaySound.mock.calls).toEqual([["open"], ["close"], ["navigate"]]);
  });

  it("apaga los sonidos y guarda la preferencia", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);
    const toggle = screen.getByRole("switch", { name: "Sonidos" });

    expect(toggle).toBeChecked();
    await user.click(toggle);

    expect(toggle).not.toBeChecked();
    expect(setSoundOutput).toHaveBeenCalledWith(false);
    expect(mockedSetSoundEnabled).toHaveBeenCalledWith(false);
  });

  it("respeta la preferencia guardada y avisa si no puede guardar otra", async () => {
    mockedSetSoundEnabled.mockRejectedValue(new Error("falla"));
    const user = userEvent.setup();
    render(<App initialTheme="dark" initialSound={false} />);
    const toggle = screen.getByRole("switch", { name: "Sonidos" });

    expect(toggle).not.toBeChecked();
    await user.click(toggle);

    expect(await screen.findByRole("alert")).toHaveTextContent("preferencia de sonido");
    expect(toggle).toBeChecked();
  });
});
