import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import {
  closeWindow,
  getWindowState,
  minimizeWindow,
  onWindowResized,
  toggleFullscreen,
  toggleMaximizeWindow,
} from "../shared/appWindow";

vi.mock("../shared/appWindow", () => ({
  closeWindow: vi.fn(),
  getWindowState: vi.fn(),
  minimizeWindow: vi.fn(),
  onWindowResized: vi.fn(),
  toggleFullscreen: vi.fn(),
  toggleMaximizeWindow: vi.fn(),
}));
vi.mock("../features/services/ServicesScreen", () => ({ ServicesScreen: () => null }));
vi.mock("../features/investments/CaucionesScreen", () => ({ CaucionesScreen: () => null }));

const mockedGetWindowState = vi.mocked(getWindowState);

describe("ventana (D-049)", () => {
  let fullscreen = false;

  beforeEach(() => {
    vi.clearAllMocks();
    fullscreen = false;
    mockedGetWindowState.mockImplementation(async () => ({ maximized: false, fullscreen }));
    vi.mocked(onWindowResized).mockResolvedValue(() => {});
    vi.mocked(toggleFullscreen).mockImplementation(async () => {
      fullscreen = !fullscreen;
    });
  });

  it("minimiza, maximiza y cierra la ventana", async () => {
    const user = userEvent.setup();
    render(<App initialTheme="dark" />);

    await user.click(screen.getByRole("button", { name: "Minimizar ventana" }));
    await user.click(screen.getByRole("button", { name: "Maximizar ventana" }));
    await user.click(screen.getByRole("button", { name: "Cerrar ventana" }));

    expect(minimizeWindow).toHaveBeenCalledTimes(1);
    expect(toggleMaximizeWindow).toHaveBeenCalledTimes(1);
    expect(closeWindow).toHaveBeenCalledTimes(1);
  });

  it("ofrece restaurar cuando la ventana pasa a estar maximizada", async () => {
    render(<App initialTheme="dark" />);
    await waitFor(() => expect(onWindowResized).toHaveBeenCalled());

    mockedGetWindowState.mockResolvedValue({ maximized: true, fullscreen: false });
    vi.mocked(onWindowResized).mock.calls[0][0]();

    expect(await screen.findByRole("button", { name: "Restaurar ventana" })).toBeInTheDocument();
  });

  it("F11 entra y sale de pantalla completa, y Escape no la cambia", async () => {
    render(<App initialTheme="dark" />);

    fireEvent.keyDown(window, { key: "F11" });
    await waitFor(() => expect(screen.queryByRole("banner")).not.toBeInTheDocument());
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "F11", repeat: true });
    expect(toggleFullscreen).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "F11" });
    expect(await screen.findByRole("banner")).toBeInTheDocument();
  });
});
