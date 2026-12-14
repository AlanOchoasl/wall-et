import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearAnnualInvestments,
  deleteInvestment,
  exportAnnualSummary,
  getAnnualSummary,
  type AnnualSummaryDto,
  type ExactMoneyDto,
  type InvestmentSummaryDto,
  type MonthResultDto,
  type ServiceTotalsDto,
} from "../../shared/api";
import { InvestmentsScreen } from "./InvestmentsScreen";

vi.mock("../iol/MarketRates", () => ({ MarketRates: () => null }));
vi.mock("../iol/RepoActivities", () => ({
  RepoActivities: ({ onImport }: { onImport?: (draft: unknown) => void }) => {
    const year = String(new Date().getFullYear());
    const draft = (month: string) => ({
      month: `${year}-${month}`,
      currencyCode: "ARS",
      capital: "2500000,00",
      tna: "24,00",
      termDays: "30",
      taxes: "4929,09",
    });
    return (
      <>
        <button type="button" onClick={() => onImport?.(draft("03"))}>
          Importar marzo
        </button>
        <button type="button" onClick={() => onImport?.(draft("05"))}>
          Importar mayo
        </button>
      </>
    );
  },
}));
vi.mock("../../shared/api", () => ({
  clearAnnualInvestments: vi.fn(),
  deleteInvestment: vi.fn(),
  exportAnnualSummary: vi.fn(),
  getAnnualSummary: vi.fn(),
  getFeeRates: vi.fn(() => new Promise(() => {})),
  previewInvestment: vi.fn(() => new Promise(() => {})),
}));

const mockedGetAnnualSummary = vi.mocked(getAnnualSummary);
const mockedExportAnnualSummary = vi.mocked(exportAnnualSummary);
const mockedDeleteInvestment = vi.mocked(deleteInvestment);
const mockedClearAnnualInvestments = vi.mocked(clearAnnualInvestments);

const serviceTotals: ServiceTotalsDto = {
  ars: {
    totalCost: { minorUnits: "1600000", currencyCode: "ARS" },
    userShare: { numeratorMinor: "20000", denominator: "3", roundedMinor: "6667", currencyCode: "ARS" },
  },
  usd: {
    totalCost: { minorUnits: "2000", currencyCode: "USD" },
    userShare: { numeratorMinor: "1000", denominator: "1", roundedMinor: "1000", currencyCode: "USD" },
  },
};

function investment(month: string, expensesMinorUnits: string): InvestmentSummaryDto {
  return {
    record: {
      id: `inv-${month}-${expensesMinorUnits}`,
      month,
      currencyCode: "ARS",
      capital: { minorUnits: "10000000", currencyCode: "ARS" },
      tna: "25,50",
      termDays: 30,
      taxes: { minorUnits: "50000", currencyCode: "ARS" },
      createdAt: "2026-03-01T00:00:00.000Z",
      updatedAt: "2026-03-01T00:00:00.000Z",
    },
    derived: {
      monthlyExpenses: { numeratorMinor: expensesMinorUnits, denominator: "1", roundedMinor: expensesMinorUnits, currencyCode: "ARS" },
      costs: { numeratorMinor: "50000", denominator: "1", roundedMinor: "50000", currencyCode: "ARS" },
      grossYield: { numeratorMinor: "100000", denominator: "1", roundedMinor: "100000", currencyCode: "ARS" },
      netYield: { numeratorMinor: "50000", denominator: "1", roundedMinor: "50000", currencyCode: "ARS" },
      coverage: { outcome: "covered" },
    },
  };
}

function exact(roundedMinor: string): ExactMoneyDto {
  return { numeratorMinor: roundedMinor, denominator: "1", roundedMinor, currencyCode: "ARS" };
}

function highlights() {
  return within(screen.getByRole("region", { name: "Resumen del ejercicio" }));
}

function annualSummary(year: string, monthInvestments: Partial<Record<string, string[]>> = {}): AnnualSummaryDto {
  return {
    year,
    serviceTotals,
    averageTna: Object.keys(monthInvestments).length > 0 ? "25,50" : null,
    months: Array.from({ length: 12 }, (_, index) => {
      const month = `${year}-${String(index + 1).padStart(2, "0")}`;
      const investments = (monthInvestments[month] ?? []).map((expense) => investment(month, expense));
      const result: MonthResultDto | null =
        investments.length > 0
          ? { netYield: investments[0].derived.netYield, coverage: { outcome: "covered" }, balance: exact("43333") }
          : null;
      return { month, result, investments };
    }),
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe("InvestmentsScreen", () => {
  beforeEach(() => {
    mockedGetAnnualSummary.mockReset();
    mockedExportAnnualSummary.mockReset();
    mockedClearAnnualInvestments.mockReset();
    mockedDeleteInvestment.mockReset();
    mockedExportAnnualSummary.mockResolvedValue({ outcome: "cancelled" });
    mockedClearAnnualInvestments.mockResolvedValue(0);
  });

  it("consulta ejercicio vigente por defecto y muestra 12 meses con las tarjetas", async () => {
    const year = String(new Date().getFullYear());
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year, { [`${year}-03`]: ["550000"] }));

    render(<InvestmentsScreen enabled />);

    expect(await screen.findByRole("table", { name: "Inversiones" })).toBeInTheDocument();
    expect(mockedGetAnnualSummary).toHaveBeenCalledWith(year);
    expect(screen.getByLabelText("Ejercicio")).toHaveValue(year);
    expect(within(screen.getByRole("table", { name: "Inversiones" })).getAllByRole("rowheader")).toHaveLength(12);
    expect(highlights().getByText("+$500,00")).toBeInTheDocument();
    expect(highlights().getByText(`Marzo de ${year} · Tras impuestos`)).toBeInTheDocument();
    expect(highlights().getByText("25,50 %")).toBeInTheDocument();
    expect(highlights().getByText("Mar")).toBeInTheDocument();
    expect(highlights().getByText("+$433,33")).toBeInTheDocument();
    expect(highlights().getByText("Superávit · Tras gastos de $66,67")).toBeInTheDocument();
  });

  it("carga la caución de IOL sobre la del mes o como nueva (D-057)", async () => {
    const user = userEvent.setup();
    const year = String(new Date().getFullYear());
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year, { [`${year}-03`]: ["550000"] }));
    render(<InvestmentsScreen enabled />);
    await screen.findByRole("table", { name: "Inversiones" });

    await user.click(screen.getByRole("button", { name: "Importar marzo" }));
    expect(screen.getByRole("dialog", { name: "Editar inversión" })).toBeInTheDocument();
    expect(screen.getByLabelText("TNA")).toHaveValue("24,00");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    await user.click(screen.getByRole("button", { name: "Importar mayo" }));
    expect(screen.getByRole("dialog", { name: "Nueva inversión" })).toBeInTheDocument();
    expect(screen.getByLabelText("Costo real")).toHaveValue("4929,09");
  });

  it("abre el alta con el mes fijo desde un mes vacío", async () => {
    const user = userEvent.setup();
    const year = String(new Date().getFullYear());
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year, { [`${year}-01`]: ["550000"] }));

    render(<InvestmentsScreen enabled />);
    await screen.findByRole("table", { name: "Inversiones" });
    await user.click(screen.getAllByRole("button", { name: "Agregar caución" })[0]);

    expect(screen.getByRole("dialog", { name: "Nueva inversión" })).toBeInTheDocument();
    expect(screen.getByLabelText("Mes")).toHaveValue(`${year}-02`);
    expect(screen.getByLabelText("Mes")).toHaveAttribute("readonly");
  });

  it("cambia de ejercicio y no consulta 12 meses individuales", async () => {
    const user = userEvent.setup();
    const currentYear = String(new Date().getFullYear());
    const previousYear = String(Number(currentYear) - 1);
    mockedGetAnnualSummary
      .mockResolvedValueOnce(annualSummary(currentYear))
      .mockResolvedValueOnce(annualSummary(previousYear, { [`${previousYear}-01`]: ["700000"] }));

    render(<InvestmentsScreen enabled />);
    await screen.findByRole("table", { name: "Inversiones" });
    await user.selectOptions(screen.getByLabelText("Ejercicio"), previousYear);

    expect(await screen.findByText("$7.000,00")).toBeInTheDocument();
    expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(2);
    expect(mockedGetAnnualSummary).toHaveBeenNthCalledWith(1, currentYear);
    expect(mockedGetAnnualSummary).toHaveBeenNthCalledWith(2, previousYear);
  });

  it("recarga al cambiar refreshToken y no consulta cuando está deshabilitado", async () => {
    const year = String(new Date().getFullYear());
    mockedGetAnnualSummary
      .mockResolvedValueOnce(annualSummary(year, { [`${year}-03`]: ["550000"] }))
      .mockResolvedValueOnce(annualSummary(year, { [`${year}-03`]: ["700000"] }));

    const { rerender } = render(<InvestmentsScreen enabled={false} refreshToken={0} />);
    expect(mockedGetAnnualSummary).not.toHaveBeenCalled();

    rerender(<InvestmentsScreen enabled refreshToken={0} />);
    expect(await screen.findByText("$5.500,00")).toBeInTheDocument();
    rerender(<InvestmentsScreen enabled refreshToken={1} />);
    expect(await screen.findByText("$7.000,00")).toBeInTheDocument();
    expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(2);
  });

  it("ignora respuesta tardía de ejercicio anterior", async () => {
    const user = userEvent.setup();
    const currentYear = String(new Date().getFullYear());
    const previousYear = String(Number(currentYear) - 1);
    const first = deferred<AnnualSummaryDto>();
    const second = deferred<AnnualSummaryDto>();
    mockedGetAnnualSummary.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    render(<InvestmentsScreen enabled />);
    await act(async () => { first.resolve(annualSummary(currentYear, { [`${currentYear}-01`]: ["550000"] })); });
    expect(await screen.findByText("$5.500,00")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Ejercicio"), previousYear);
    expect(mockedGetAnnualSummary).toHaveBeenNthCalledWith(2, previousYear);

    await act(async () => { second.resolve(annualSummary(previousYear, { [`${previousYear}-01`]: ["700000"] })); });
    expect(await screen.findByText("$7.000,00")).toBeInTheDocument();
    expect(screen.queryByText("$5.500,00")).not.toBeInTheDocument();
  });

  it("presenta el error del ejercicio y oculta datos anteriores", async () => {
    const currentYear = String(new Date().getFullYear());
    const previousYear = String(Number(currentYear) - 1);
    mockedGetAnnualSummary
      .mockResolvedValueOnce(annualSummary(currentYear, { [`${currentYear}-01`]: ["550000"] }))
      .mockRejectedValueOnce(new Error("sin conexión"));

    const user = userEvent.setup();
    render(<InvestmentsScreen enabled />);
    expect(await screen.findByText("$5.500,00")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Ejercicio"), previousYear);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo cargar el ejercicio anual: sin conexión",
    );
    expect(screen.queryByText("$5.500,00")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("muestra los doce meses vacíos de un ejercicio sin inversiones", async () => {
    const year = String(new Date().getFullYear());
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year));

    render(<InvestmentsScreen enabled />);

    const table = await screen.findByRole("table", { name: "Inversiones" });
    expect(within(table).getAllByRole("rowheader")).toHaveLength(12);
    expect(within(table).getAllByText("Sin inversiones")).toHaveLength(12);
  });

  it("exporta el ejercicio sin calcular datos en la interfaz", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year));
    mockedExportAnnualSummary.mockResolvedValue({
      outcome: "exported",
      path: "C:/exports/cauciones-2026.pdf",
    });

    render(<InvestmentsScreen enabled />);
    await screen.findByRole("table", { name: "Inversiones" });
    await user.click(screen.getByRole("button", { name: "Exportar PDF" }));

    expect(mockedExportAnnualSummary).toHaveBeenCalledWith(year);
    expect(await screen.findByRole("status")).toHaveTextContent("PDF exportado");
  });

  it("presenta la cancelación de exportación como estado no erróneo", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year));

    render(<InvestmentsScreen enabled />);
    await screen.findByRole("table", { name: "Inversiones" });
    await user.click(screen.getByRole("button", { name: "Exportar PDF" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Exportación cancelada.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("presenta errores de guardado de exportación", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year));
    mockedExportAnnualSummary.mockRejectedValue(new Error("disco lleno"));

    render(<InvestmentsScreen enabled />);
    await screen.findByRole("table", { name: "Inversiones" });
    await user.click(screen.getByRole("button", { name: "Exportar PDF" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("disco lleno");
  });

  it("limpia el ejercicio tras confirmación explícita y refresca el resumen", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary
      .mockResolvedValueOnce(annualSummary(year, { [`${year}-03`]: ["550000"] }))
      .mockResolvedValueOnce(annualSummary(year));
    mockedClearAnnualInvestments.mockResolvedValue(2);
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<InvestmentsScreen enabled />);
    await screen.findByText(/Enero/);
    await user.click(screen.getByRole("button", { name: "Limpiar ejercicio" }));

    await waitFor(() => expect(mockedClearAnnualInvestments).toHaveBeenCalledWith(year));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Se eliminaron 2 inversiones del ejercicio " + year + ".")).toBeInTheDocument();
    expect(within(screen.getByRole("row", { name: /Marzo/i })).getByText("Sin inversiones")).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it("no limpia si el usuario cancela la confirmación", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year, { [`${year}-03`]: ["550000"] }));
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<InvestmentsScreen enabled />);
    await screen.findByText(/Enero/);
    await user.click(screen.getByRole("button", { name: "Limpiar ejercicio" }));

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(mockedClearAnnualInvestments).not.toHaveBeenCalled();
    expect(screen.getByText("$100.000,00")).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it("muestra mensaje idempotente cuando no hay inversiones para limpiar", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary
      .mockResolvedValueOnce(annualSummary(year))
      .mockResolvedValueOnce(annualSummary(year));
    mockedClearAnnualInvestments.mockResolvedValue(0);
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<InvestmentsScreen enabled />);
    await screen.findByText(/Enero/);
    await user.click(screen.getByRole("button", { name: "Limpiar ejercicio" }));

    await waitFor(() => expect(mockedClearAnnualInvestments).toHaveBeenCalledWith(year));
    expect(screen.getByText(`No había inversiones para eliminar en el ejercicio ${year}.`)).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it("muestra error y mantiene estado cuando falla la limpieza", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year, { [`${year}-03`]: ["550000"] }));
    mockedClearAnnualInvestments.mockRejectedValue(new Error("fallo limpieza"));
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<InvestmentsScreen enabled />);
    await screen.findByText(/Enero/);
    await user.click(screen.getByRole("button", { name: "Limpiar ejercicio" }));

    await waitFor(() => expect(screen.getByText("fallo limpieza")).toBeInTheDocument());
    expect(screen.getByText("$100.000,00")).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it("abre las tarifas desde la pantalla", async () => {
    const user = userEvent.setup();
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(String(new Date().getFullYear())));

    render(<InvestmentsScreen enabled />);
    await user.click(screen.getByRole("button", { name: "Tarifas" }));
    expect(screen.getByRole("dialog", { name: "Tarifas" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("elimina una sola caución tras confirmar y vuelve a ofrecer el alta del mes", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary
      .mockResolvedValueOnce(annualSummary(year, { [`${year}-03`]: ["550000"] }))
      .mockResolvedValueOnce(annualSummary(year));
    mockedDeleteInvestment.mockResolvedValue(undefined);

    render(<InvestmentsScreen enabled />);
    await user.click(await screen.findByRole("button", { name: "Eliminar" }));

    const dialog = screen.getByRole("dialog", { name: "Eliminar caución" });
    expect(dialog).toHaveTextContent(
      `¿Eliminar la caución de marzo de ${year} por $100.000,00, con TNA de 25,50 % y plazo de 30 días? Esta acción no se puede deshacer.`,
    );
    expect(mockedDeleteInvestment).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Eliminar" }));

    expect(mockedDeleteInvestment).toHaveBeenCalledExactlyOnceWith(`inv-${year}-03-550000`);
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Agregar caución" })).toHaveLength(12));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockedClearAnnualInvestments).not.toHaveBeenCalled();
  });

  it("no elimina la caución al cancelar y muestra el error si falla", async () => {
    const year = String(new Date().getFullYear());
    const user = userEvent.setup();
    mockedGetAnnualSummary.mockResolvedValue(annualSummary(year, { [`${year}-03`]: ["550000"] }));
    mockedDeleteInvestment.mockRejectedValue(new Error("fallo eliminación"));

    render(<InvestmentsScreen enabled />);
    await user.click(await screen.findByRole("button", { name: "Eliminar" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockedDeleteInvestment).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    const dialog = screen.getByRole("dialog", { name: "Eliminar caución" });
    await user.click(within(dialog).getByRole("button", { name: "Eliminar" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("fallo eliminación");
    expect(screen.getByText("$100.000,00")).toBeInTheDocument();
    expect(mockedGetAnnualSummary).toHaveBeenCalledTimes(1);
  });

  it.each<[string, MonthResultDto | null, string]>([
    ["déficit", { netYield: exact("100"), coverage: { outcome: "deficit", amount: exact("6567") }, balance: exact("-6567") }, "Déficit · Tras gastos de $66,67"],
    ["gastos en cero", { netYield: exact("100"), coverage: { outcome: "zero_expenses" }, balance: null }, "Gastos en cero"],
    ["gastos en dólares", { netYield: exact("100"), coverage: { outcome: "incompatible_currencies" }, balance: null }, "Monedas incompatibles · Hay gastos en dólares"],
    ["ejercicio vacío", null, "Sin cauciones en pesos"],
  ])("la tarjeta de cobertura informa %s", async (_name, result, detail) => {
    const summary = annualSummary(String(new Date().getFullYear()));
    summary.months[0].result = result;
    mockedGetAnnualSummary.mockResolvedValue(summary);

    render(<InvestmentsScreen enabled />);
    await screen.findByRole("table", { name: "Inversiones" });

    const card = highlights().getByText("Cobertura mensual").parentElement;
    expect(card).toHaveTextContent(detail);
    expect(card).toHaveTextContent(result?.balance ? "-$65,67" : "—");
  });
});
