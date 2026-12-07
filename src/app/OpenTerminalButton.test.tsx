import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { openTerminal } from "../shared/api";
import { CommandError } from "../shared/commands";
import { Header } from "./Header";

vi.mock("../shared/api", () => ({ openTerminal: vi.fn() }));

const mockedOpenTerminal = vi.mocked(openTerminal);

function renderHeader() {
  render(
    <Header sectionTitle="Inicio" theme="dark" themeSaving={false} onThemeChange={vi.fn()} />,
  );
  return screen.getByRole("button", { name: "Abrir terminal" });
}

describe("OpenTerminalButton", () => {
  beforeEach(() => {
    mockedOpenTerminal.mockReset();
    mockedOpenTerminal.mockResolvedValue(null);
  });

  it("muestra el control en el encabezado y abre la terminal solo al activarlo", async () => {
    const button = renderHeader();
    expect(mockedOpenTerminal).not.toHaveBeenCalled();

    await userEvent.click(button);

    expect(mockedOpenTerminal).toHaveBeenCalledExactlyOnceWith();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("muestra el error, permite reintentar y lo limpia al abrir correctamente", async () => {
    mockedOpenTerminal.mockRejectedValueOnce(
      new CommandError({ code: "terminal", message: "No se pudo abrir la terminal: acceso denegado" }),
    );
    const button = renderHeader();

    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo abrir la terminal: acceso denegado",
    );

    await userEvent.click(button);
    expect(mockedOpenTerminal).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("un doble clic abre una sola terminal", async () => {
    await userEvent.dblClick(renderHeader());

    expect(mockedOpenTerminal).toHaveBeenCalledTimes(1);
  });

  it("ignora nuevas activaciones mientras la apertura está en curso", async () => {
    let finish: (value: null) => void = () => {};
    mockedOpenTerminal.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const button = renderHeader();

    button.focus();
    await userEvent.keyboard("{Enter}{Enter}");

    expect(mockedOpenTerminal).toHaveBeenCalledTimes(1);
    finish(null);
  });
});
