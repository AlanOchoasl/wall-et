import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getFeeRates, setFeeRates } from "../../shared/api";
import { FeeRatesModal } from "./FeeRatesModal";

vi.mock("../../shared/api", () => ({
  getFeeRates: vi.fn(),
  setFeeRates: vi.fn(),
}));

const mockedGetFeeRates = vi.mocked(getFeeRates);
const mockedSetFeeRates = vi.mocked(setFeeRates);

describe("FeeRatesModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetFeeRates.mockImplementation((currencyCode) =>
      Promise.resolve({
        rates: {
          commission: currencyCode === "ARS" ? "1,80" : "0,40",
          marketFee: "0,045",
          vat: "21,00",
        },
        verified: currencyCode === "ARS",
      }),
    );
  });

  it("carga las tarifas de cada moneda y marca las de USD sin verificar", async () => {
    render(<FeeRatesModal onClose={vi.fn()} onSaved={vi.fn()} />);

    const commission = screen.getByLabelText("Comisión anual (%)");
    expect(screen.getByLabelText("Moneda")).toHaveFocus();
    await waitFor(() => expect(commission).toHaveValue("1,80"));
    expect(screen.queryByText(/Sin verificar/)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Moneda"), { target: { value: "USD" } });
    await waitFor(() => expect(commission).toHaveValue("0,40"));
    expect(screen.getByText(/Sin verificar/)).toBeInTheDocument();
  });

  it("asocia el error al campo, conserva lo escrito y no cierra", async () => {
    const onSaved = vi.fn();
    mockedSetFeeRates.mockRejectedValue({
      code: "validation",
      message: "Porcentaje inválido.",
      field: "marketFee",
    });
    render(<FeeRatesModal onClose={vi.fn()} onSaved={onSaved} />);
    const marketFee = screen.getByLabelText("Derechos cada 90 días (%)");
    await waitFor(() => expect(marketFee).toBeEnabled());

    fireEvent.change(marketFee, { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar tarifas" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Porcentaje inválido.");
    expect(marketFee).toHaveAttribute("aria-invalid", "true");
    expect(marketFee).toHaveValue("x");
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("informa un error de carga y cierra con Escape sin guardar", async () => {
    const onClose = vi.fn();
    mockedGetFeeRates.mockRejectedValue({ code: "persistence", message: "Sin acceso." });
    render(<FeeRatesModal onClose={onClose} onSaved={vi.fn()} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Sin acceso.");
    expect(screen.getByRole("button", { name: "Guardar tarifas" })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockedSetFeeRates).not.toHaveBeenCalled();
  });
});
