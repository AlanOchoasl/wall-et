import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  type AnnualSummaryDto,
  getAnnualSummary,
  getMovementsMonth,
  listActiveServices,
  type MovementMonthDto,
  type MonthResultDto,
  type ServiceRecordDto,
} from "../../shared/api";
import { HomeScreen } from "./HomeScreen";

vi.mock("../iol/IolBalance", () => ({ IolBalance: () => null }));
vi.mock("../movements/LatestMovements", () => ({ LatestMovements: () => null }));
vi.mock("../cards/DebitCards", () => ({ DebitCards: () => null }));
vi.mock("../../shared/api", () => ({
  getAnnualSummary: vi.fn(),
  getMovementsMonth: vi.fn(),
  listActiveServices: vi.fn(),
}));
vi.mock("../investments/formatInvestmentDisplay", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../investments/formatInvestmentDisplay")>()),
  currentMonthCode: () => "2026-12",
}));

const mockedGetAnnualSummary = vi.mocked(getAnnualSummary);
const mockedListActiveServices = vi.mocked(listActiveServices);

function exact(numeratorMinor: string, currencyCode: "ARS" | "USD" = "ARS") {
  return { numeratorMinor, denominator: "1", roundedMinor: numeratorMinor, currencyCode };
}

function summary(november: MonthResultDto | null, usdShare = "0"): AnnualSummaryDto {
  return {
    year: "2026",
    averageTna: null,
    serviceTotals: {
      ars: { totalCost: { minorUnits: "8985613", currencyCode: "ARS" }, userShare: exact("7599903") },
      usd: { totalCost: { minorUnits: usdShare, currencyCode: "USD" }, userShare: exact(usdShare, "USD") },
    },
    months: Array.from({ length: 12 }, (_, index) => ({
      month: `2026-${String(index + 1).padStart(2, "0")}`,
      result: index === 10 ? november : null,
      investments: [],
    })),
  };
}

function movements(total: string): MovementMonthDto {
  const zero = (currencyCode: "ARS" | "USD") => ({ minorUnits: "0", currencyCode });
  const flow = (currency: "ARS" | "USD") => ({ income: zero(currency), expense: zero(currency) });
  return {
    month: "2026-12",
    movements: [],
    totals: { ars: flow("ARS"), usd: flow("USD") },
    result: { investments: exact("0"), services: exact("0"), total: exact(total) },
    cards: [],
    categories: [],
  };
}

function renderHome() {
  const handlers = {
    onNavigateServices: vi.fn(),
    onNavigateCauciones: vi.fn(),
    onNavigateMovements: vi.fn(),
  };
  render(<HomeScreen refreshToken={0} {...handlers} />);
  return handlers;
}

describe("HomeScreen (D-050)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMovementsMonth).mockResolvedValue(movements("0"));
    mockedListActiveServices.mockResolvedValue(
      Array.from({ length: 4 }, () => ({}) as ServiceRecordDto),
    );
  });

  it("muestra el título y resume servicios y el superávit del último mes", async () => {
    mockedGetAnnualSummary.mockResolvedValue(
      summary({ netYield: exact("5145675"), coverage: { outcome: "covered" }, balance: exact("2087764") }),
    );
    renderHome();

    expect(screen.getByRole("heading", { name: "Wall-et", level: 1 })).toBeInTheDocument();
    expect(await screen.findByText("$75.999,03")).toHaveAttribute("data-tone", "lime");
    expect(screen.getByText("* Costo personal · 4 servicios activos")).toBeInTheDocument();
    expect(screen.getByText("+$20.877,64")).toHaveAttribute("data-tone", "success");
    expect(screen.getByText("* Superávit: cubre los gastos · Noviembre de 2026")).toBeInTheDocument();
    expect(screen.queryByText(/Estado de la aplicación/)).not.toBeInTheDocument();
  });

  it("marca el déficit en rojo y suma los gastos en dólares", async () => {
    mockedGetAnnualSummary.mockResolvedValue(
      summary(
        {
          netYield: exact("100"),
          coverage: { outcome: "deficit", amount: exact("599538") },
          balance: exact("-599538"),
        },
        "1000",
      ),
    );
    renderHome();

    expect(await screen.findByText("-$5.995,38")).toHaveAttribute("data-tone", "error");
    expect(screen.getByText("* Déficit: no cubre los gastos · Noviembre de 2026")).toBeInTheDocument();
    expect(screen.getByText(/4 servicios activos · US\$\s?10,00 en dólares/)).toBeInTheDocument();
  });

  it("sin cauciones ni movimientos muestra el mes sin diferencia y lleva a cada sección", async () => {
    mockedGetAnnualSummary.mockResolvedValue(summary(null));
    const user = userEvent.setup();
    const handlers = renderHome();

    expect(await screen.findByText("* Sin cauciones en pesos este año")).toBeInTheDocument();
    expect(screen.getByText("$0,00")).toHaveAttribute("data-tone", "muted");
    expect(screen.getByText("* Sin diferencia: ni sobra ni falta · Diciembre de 2026")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Suscripciones y servicios/ }));
    await user.click(screen.getByRole("button", { name: /^Cauciones bursátiles/ }));
    await user.click(screen.getByRole("button", { name: /^Resultado del mes/ }));
    expect(handlers.onNavigateServices).toHaveBeenCalledTimes(1);
    expect(handlers.onNavigateCauciones).toHaveBeenCalledTimes(1);
    expect(handlers.onNavigateMovements).toHaveBeenCalledTimes(1);
  });

  it("muestra el resultado del mes en verde con superávit y en rojo con déficit", async () => {
    mockedGetAnnualSummary.mockResolvedValue(summary(null));
    vi.mocked(getMovementsMonth).mockResolvedValue(movements("3337864"));
    const { unmount } = render(<HomeScreen refreshToken={0} onNavigateServices={vi.fn()} onNavigateCauciones={vi.fn()} onNavigateMovements={vi.fn()} />);

    expect(await screen.findByText("+$33.378,64")).toHaveAttribute("data-tone", "success");
    expect(screen.getByText("* Superávit: entró más de lo que salió · Diciembre de 2026")).toBeInTheDocument();
    unmount();

    vi.mocked(getMovementsMonth).mockResolvedValue(movements("-150000"));
    renderHome();
    expect(await screen.findByText("-$1.500,00")).toHaveAttribute("data-tone", "error");
    expect(screen.getByText("* Déficit: salió más de lo que entró · Diciembre de 2026")).toBeInTheDocument();
  });

  it("avisa si no puede cargar los datos", async () => {
    mockedGetAnnualSummary.mockRejectedValue(new Error("falla"));
    renderHome();

    expect(await screen.findAllByText("* No se pudieron cargar los datos")).toHaveLength(3);
  });
});
