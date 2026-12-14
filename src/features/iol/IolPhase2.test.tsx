import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getIolRateAlert,
  iolBalances,
  iolCheckRateAlert,
  iolPortfolio,
  iolRepoActivities,
  iolRepoCauciones,
  iolRepoRates,
  iolStatus,
  setIolRateAlert,
} from "../../shared/api";
import { IolBalance } from "./IolBalance";
import { MarketRates } from "./MarketRates";
import { PortfolioScreen } from "./PortfolioScreen";
import { RateAlertWatcher } from "./RateAlertWatcher";
import { RepoActivities } from "./RepoActivities";

vi.mock("../../shared/sound", () => ({ playSound: vi.fn() }));
vi.mock("../../shared/api", () => ({
  getIolRateAlert: vi.fn(),
  iolBalances: vi.fn(),
  iolCheckRateAlert: vi.fn(),
  iolConnect: vi.fn(),
  iolDisconnect: vi.fn(),
  iolPortfolio: vi.fn(),
  iolRepoActivities: vi.fn(),
  iolRepoCauciones: vi.fn(() => Promise.resolve([])),
  iolRepoRates: vi.fn(),
  iolStatus: vi.fn(),
  setIolRateAlert: vi.fn(),
}));

const exact = (roundedMinor: string, currencyCode: "ARS" | "USD") => ({
  numeratorMinor: roundedMinor,
  denominator: "1",
  roundedMinor,
  currencyCode,
});

describe("InvertirOnline, fase 2 (D-056)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(iolStatus).mockResolvedValue({ connected: true, remembered: false });
    vi.mocked(getIolRateAlert).mockResolvedValue({ enabled: false, threshold: "" });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("el saldo muestra comprometido, total y plazos, marcado como dato de IOL", async () => {
    vi.mocked(iolBalances).mockResolvedValue({
      ars: {
        available: exact("100000", "ARS"),
        availableLater: [{ term: "24 h", amount: exact("250000", "ARS") }],
        committed: exact("50000", "ARS"),
        total: exact("150000", "ARS"),
      },
      usd: null,
    });
    render(<IolBalance refreshToken={0} />);

    expect(await screen.findByText("$1.000,00")).toBeInTheDocument();
    expect(screen.getByText("Comprometido $500,00")).toBeInTheDocument();
    expect(screen.getByText("Total $1.500,00")).toBeInTheDocument();
    expect(screen.getByText("24 h $2.500,00")).toBeInTheDocument();
    expect(within(screen.getByRole("heading", { name: /InvertirOnline/ })).getByText("IOL")).toBeInTheDocument();
    expect(screen.getByText("Sin aviso de tasa")).toBeInTheDocument();
  });

  it("configura el aviso de tasa", async () => {
    vi.mocked(iolBalances).mockResolvedValue({ ars: null, usd: null });
    vi.mocked(setIolRateAlert)
      .mockRejectedValueOnce({ code: "validation", message: "Escribí una TNA entre 0 y 1000, por ejemplo 35,5." })
      .mockResolvedValueOnce({ enabled: true, threshold: "35,50" });
    const user = userEvent.setup();
    render(<IolBalance refreshToken={0} />);

    await user.click(await screen.findByRole("button", { name: "Configurar aviso de tasa" }));
    const dialog = screen.getByRole("dialog");
    const input = within(dialog).getByLabelText("TNA mínima de colocador (%)");
    await user.type(input, "abc");
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Escribí una TNA");

    await user.clear(input);
    await user.type(input, "35,5");
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

    expect(setIolRateAlert).toHaveBeenLastCalledWith(true, "35,5");
    expect(await screen.findByText("Aviso de caución: TNA 35,50 % o más")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("las tasas se actualizan cada minuto y resaltan las que alcanzan el aviso", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(iolRepoRates)
      .mockResolvedValueOnce([{ termDays: 1, dueDate: "2026-12-15", lenderRate: "32,13", borrowerRate: null }])
      .mockResolvedValue([
        { termDays: 1, dueDate: "2026-12-15", lenderRate: "36,00", borrowerRate: null, aboveAlert: true },
      ]);
    render(<MarketRates currency="ARS" onPick={vi.fn()} />);

    expect(await screen.findByRole("button", { name: "Usar 32,13 % a 1 días (colocador)" })).toBeInTheDocument();
    expect(screen.getByText(/En vivo/)).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    const alert = await screen.findByRole("button", { name: "Usar 36,00 % a 1 días (colocador), alcanza tu aviso" });
    expect(alert).toHaveClass("market-rates__rate--alert");
    expect(iolRepoRates).toHaveBeenCalledTimes(2);
  });

  it("el vigilante revisa el aviso al abrir y cada minuto, sin mostrar errores", async () => {
    vi.useFakeTimers();
    vi.mocked(iolCheckRateAlert).mockRejectedValue({ code: "iol_network", message: "x" });
    const { unmount } = render(<RateAlertWatcher />);

    expect(iolCheckRateAlert).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(iolCheckRateAlert).toHaveBeenCalledTimes(2);

    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(iolCheckRateAlert).toHaveBeenCalledTimes(2);
  });

  it("la cartera alterna entre pesos y dólar MEP", async () => {
    vi.mocked(iolPortfolio).mockImplementation((valuation) =>
      Promise.resolve({
        valuation,
        total: valuation === "MEP" ? exact("152075", "USD") : exact("181000000", "ARS"),
        groups: [
          {
            label: "Bonos",
            color: 0,
            weightPercent: "60,13",
            arcStart: "0.00",
            arcLength: "59.53",
            positions: [
          {
            symbol: "AL30",
            name: "Bono AL30",
            kind: "bonos",
            quantity: "1.500",
            price: exact("6200000", "ARS"),
            averageCost: exact("6150050", "ARS"),
            profitLoss: valuation === "MEP" ? exact("525", "USD") : exact("-62000", "ARS"),
            profitLossPercent: valuation === "MEP" ? "0,81" : "-0,50",
            weightPercent: "60,13",
            trend: valuation === "MEP" ? "gain" : "loss",
          },
            ],
          },
          {
            label: "CEDEARs",
            color: 1,
            weightPercent: "39,87",
            arcStart: "60.13",
            arcLength: "39.27",
            positions: [
              {
                symbol: "KO",
                name: "Cedear Coca Cola",
                kind: "CEDEARS",
                quantity: "4",
                price: null,
                averageCost: null,
                profitLoss: exact("5188000", "ARS"),
                profitLossPercent: null,
                weightPercent: "39,87",
                trend: "gain",
              },
            ],
          },
        ],
        mepRate: exact("119025", "ARS"),
        mepDate: "2026-12-12",
        mepImplied: false,
      }),
    );
    const user = userEvent.setup();
    const { rerender } = render(<PortfolioScreen refreshToken={0} />);
    expect(iolPortfolio).not.toHaveBeenCalled();

    rerender(<PortfolioScreen refreshToken={1} />);
    expect(await screen.findAllByText("$1.810.000,00")).toHaveLength(2);
    expect(screen.getByText("$1.190,25")).toBeInTheDocument();
    expect(screen.getByText("Cotización del 12/12 según IOL")).toBeInTheDocument();
    const row = screen.getByRole("row", { name: /AL30/ });
    expect(row).toHaveTextContent("1.500");
    expect(within(row).getByText("-$620,00").closest("td")).toHaveClass("portfolio__value--negative");
    // Sin porcentaje de IOL, el color sale igual del signo (D-058).
    const ko = screen.getByRole("row", { name: /KO/ });
    expect(within(ko).getByText("$51.880,00").closest("td")).toHaveClass("portfolio__value--positive");
    expect(screen.getByRole("rowheader", { name: /CEDEARs 39,87 %/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Distribución de tu cartera: Bonos 60,13 %, CEDEARs 39,87 %" })).toBeInTheDocument();
    const legend = screen.getByRole("list", { name: "Instrumentos de tu cartera" });
    expect(within(legend).getAllByRole("listitem")[1]).toHaveTextContent("CEDEARs1 activo39,87 %");
    await user.hover(within(legend).getAllByRole("listitem")[1]);
    expect(document.querySelector(".portfolio-chart__center")).toHaveTextContent("CEDEARs39,87 %");

    await user.click(screen.getByRole("button", { name: "Dólar MEP" }));
    expect(await screen.findAllByText("US$ 1.520,75")).toHaveLength(2);
    expect(iolPortfolio).toHaveBeenLastCalledWith("MEP");
    expect(screen.getByRole("button", { name: "Dólar MEP" })).toHaveAttribute("aria-pressed", "true");
  });

  it("la cartera sin conexión invita a conectar", async () => {
    vi.mocked(iolStatus).mockResolvedValue({ connected: false, remembered: false });
    render(<PortfolioScreen refreshToken={1} />);

    expect(await screen.findByText("Conectá InvertirOnline en Inicio para ver tu cartera.")).toBeInTheDocument();
    expect(iolPortfolio).not.toHaveBeenCalled();
  });

  it("lista las operaciones de caución del mes elegido", async () => {
    vi.mocked(iolRepoActivities).mockResolvedValue([
      {
        id: "7",
        kind: "Liquidación",
        tradeDate: "2026-12-08",
        settlementDate: "2026-12-09",
        netAmount: exact("10025075", "ARS"),
        commission: exact("1050", "ARS"),
        vat: exact("220", "ARS"),
        other: null,
        status: "Completada",
      },
    ]);
    const user = userEvent.setup();
    render(<RepoActivities enabled />);

    await screen.findByText("$100.250,75");
    const row = screen.getAllByRole("row")[1];
    expect(row).toHaveTextContent("08/12");
    expect(row).toHaveTextContent("$100.250,75");
    expect(row).toHaveTextContent("$10,50");
    expect(row).toHaveTextContent("Completada");

    const month = screen.getByLabelText("Mes");
    await user.clear(month);
    await user.type(month, "2026-11");
    expect(iolRepoActivities).toHaveBeenLastCalledWith("2026-11");
  });

  it("vuelve a buscar las operaciones cada vez que se abre Cauciones", async () => {
    vi.mocked(iolStatus).mockResolvedValueOnce({ connected: false, remembered: false });
    vi.mocked(iolRepoActivities).mockResolvedValue([]);
    const { rerender } = render(<RepoActivities enabled refreshToken={1} />);
    expect(await screen.findByText("Conectá InvertirOnline en Inicio para ver tus operaciones.")).toBeInTheDocument();

    rerender(<RepoActivities enabled refreshToken={2} />);
    expect(await screen.findByText("No hay operaciones de caución en este mes.")).toBeInTheDocument();
  });

  it("arma la caución real y la ofrece para cargar en el mes", async () => {
    vi.mocked(iolRepoActivities).mockResolvedValue([]);
    const draft = {
      month: "2026-12",
      currencyCode: "ARS" as const,
      capital: "2500000,00",
      tna: "24,00",
      termDays: "30",
      taxes: "4929,09",
    };
    vi.mocked(iolRepoCauciones).mockResolvedValue([
      {
        startDate: "2026-12-09",
        dueDate: "2027-01-08",
        termDays: 30,
        capital: exact("250000000", "ARS"),
        tna: "24,00",
        grossInterest: exact("4931507", "ARS"),
        costs: exact("492909", "ARS"),
        netInterest: exact("4438598", "ARS"),
        draft,
      },
      {
        startDate: "2026-12-20",
        dueDate: null,
        termDays: null,
        capital: exact("100000", "ARS"),
        tna: null,
        grossInterest: null,
        costs: null,
        netInterest: null,
        draft: null,
      },
    ]);
    const onImport = vi.fn();
    const user = userEvent.setup();
    render(<RepoActivities enabled onImport={onImport} />);

    const list = await screen.findByRole("list", { name: "Cauciones colocadas en el mes según IOL" });
    const [real, open] = within(list).getAllByRole("listitem");
    expect(real).toHaveTextContent("24,00 %");
    expect(real).toHaveTextContent("30 días");
    expect(real).toHaveTextContent("$4.929,09");
    expect(real).toHaveTextContent("$44.385,98");
    expect(open).toHaveTextContent("Falta la liquidación en IOL");

    await user.click(within(real).getByRole("button", { name: "Cargar en diciembre" }));
    expect(onImport).toHaveBeenCalledWith(draft);
  });

  it("no busca operaciones hasta abrir Cauciones", () => {
    render(<RepoActivities enabled={false} />);
    expect(iolStatus).not.toHaveBeenCalled();
  });
});
