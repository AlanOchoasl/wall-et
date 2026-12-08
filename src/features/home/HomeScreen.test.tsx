import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HomeScreen } from "./HomeScreen";

describe("HomeScreen", () => {
  it("renderiza landing minimalista con accesos y estado técnico", () => {
    render(
      <HomeScreen
        status={{
          appName: "App de Finanzas",
          version: "0.1.0",
          databaseReady: true,
          schemaVersion: 1,
          currencyCode: "ARS",
        }}
        statusError={null}
        onNavigateServices={vi.fn()}
        onNavigateCauciones={vi.fn()}
        onNavigateSplit={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Tu espacio personal de finanzas" }),
    ).toBeInTheDocument();
    expect(screen.getByText("0.1.0")).toBeInTheDocument();
    expect(screen.getByText("Lista (esquema 1)")).toBeInTheDocument();
    expect(screen.getByText("ARS")).toBeInTheDocument();
    expect(screen.queryByText(/KPI/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/gráfico/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/actividad reciente/i)).not.toBeInTheDocument();
  });
});
