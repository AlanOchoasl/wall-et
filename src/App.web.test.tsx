import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { App } from "./App";
import { invokeCommand } from "./shared/commands";

vi.mock("./shared/platform", () => ({ IS_WEB: true }));
vi.mock("./shared/commands", () => ({ invokeCommand: vi.fn(() => new Promise(() => {})) }));

it("la web no muestra InvertirOnline ni los controles de la ventana (D-061, D-063)", () => {
  render(<App initialTheme="dark" />);

  expect(screen.getByRole("heading", { name: "Wall-et" })).toBeInTheDocument();
  expect(screen.queryByText(/InvertirOnline|IOL/i)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /minimizar|maximizar|cerrar ventana/i })).not.toBeInTheDocument();
  const commands = vi.mocked(invokeCommand).mock.calls.map(([command]) => command);
  expect(commands).not.toHaveLength(0);
  expect(commands.filter((command) => command.includes("iol"))).toEqual([]);
});
