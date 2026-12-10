import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  type AnnualSummaryDto,
  type ExpenseSplitDto,
  getAnnualSummary,
  listActiveServices,
  type MonthResultDto,
  type ServiceRecordDto,
} from "../../shared/api";
import { HomeScreen } from "./HomeScreen";

vi.mock("../movements/LatestMovements", () => ({ LatestMovements: () => null }));
vi.mock("../cards/DebitCards", () => ({ DebitCards: () => null }));
vi.mock("../../shared/api", () => ({
  getAnnualSummary: vi.fn(),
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

function renderHome(split: ExpenseSplitDto | null = null) {
  const handlers = {
    onNavigateServices: vi.fn(),
    onNavigateCauciones: vi.fn(),
    onNavigateSplit: vi.fn(),
  };
  render(<HomeScreen refreshToken={0} split={split} {...handlers} />);
  return handlers;
}

describe("HomeScreen (D-050)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("sin cauciones ni división muestra invitaciones y lleva a cada sección", async () => {
    mockedGetAnnualSummary.mockResolvedValue(summary(null));
    const user = userEvent.setup();
    const handlers = renderHome();

    expect(await screen.findByText("* Sin cauciones en pesos este año")).toBeInTheDocument();
    expect(screen.getByText("Sin gastos")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Suscripciones y servicios/ }));
    await user.click(screen.getByRole("button", { name: /^Cauciones bursátiles/ }));
    await user.click(screen.getByRole("button", { name: /^Dividir gastos/ }));
    expect(handlers.onNavigateServices).toHaveBeenCalledTimes(1);
    expect(handlers.onNavigateCauciones).toHaveBeenCalledTimes(1);
    expect(handlers.onNavigateSplit).toHaveBeenCalledTimes(1);
  });

  it("resume la división en curso", () => {
    mockedGetAnnualSummary.mockReturnValue(new Promise(() => {}));
    renderHome({
      participants: [{}, {}, {}] as ExpenseSplitDto["participants"],
      total: { minorUnits: "3000000", currencyCode: "ARS" },
      share: exact("1000000"),
      transfers: [],
    });

    expect(screen.getByText("$10.000,00")).toBeInTheDocument();
    expect(screen.getByText("* Por persona · 3 personas · Total $30.000,00")).toBeInTheDocument();
  });

  it("avisa si no puede cargar los datos", async () => {
    mockedGetAnnualSummary.mockRejectedValue(new Error("falla"));
    renderHome();

    expect(await screen.findAllByText("* No se pudieron cargar los datos")).toHaveLength(2);
  });
});
