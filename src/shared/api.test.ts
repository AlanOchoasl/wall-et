import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";

import {
  createInvestment,
  createService,
  deleteInvestment,
  deleteService,
  clearAnnualInvestments,
  exportAnnualSummary,
  freezeService,
  getAnnualSummary,
  getMonthlySummary,
  getServiceTotals,
  getSoundEnabled,
  getTheme,
  listActiveServices,
  listFrozenServices,
  listInvestmentsByMonth,
  openTerminal,
  reactivateService,
  setSoundEnabled,
  setTheme,
  getFeeRates,
  previewInvestment,
  setFeeRates,
  updateInvestment,
  type ExactMoneyDto,
  updateService,
  type CreateInvestmentInputDto,
  type CreateServiceInputDto,
  type CoverageOutcomeDto,
  type InvestmentSummaryDto,
  type MonthlySummaryDto,
  type ServiceRecordDto,
  type ServiceTotalsDto,
  type UpdateInvestmentInputDto,
  type UpdateServiceInputDto,
} from "./api";
import { CommandError } from "./commands";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

const mockedInvoke = vi.mocked(invoke);

const record: ServiceRecordDto = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Luz",
  totalCost: {
    minorUnits: "1000000",
    currencyCode: "ARS",
  },
  myShare: {
    numeratorMinor: "10000",
    denominator: "3",
    roundedMinor: "3333",
    currencyCode: "ARS",
  },
  sharedPeopleCount: 3,
  notes: null,
  category: null,
  billingDay: null,
  cardLastFour: null,
  status: "active",
  createdAt: "2026-11-23T12:00:00.000Z",
  updatedAt: "2026-11-23T12:00:00.000Z",
};

const createInput: CreateServiceInputDto = {
  name: "Luz",
  totalCost: "10000,00",
  currencyCode: "ARS",
  sharedPeopleCount: 3,
  notes: null,
  category: null,
  billingDay: null,
  cardLastFour: null,
};

const updateInput: UpdateServiceInputDto = {
  name: "Luz",
  totalCost: "12000,00",
  sharedPeopleCount: 4,
  notes: null,
  category: null,
  billingDay: null,
  cardLastFour: null,
};

describe("contrato de cobertura", () => {
  it("acepta los cuatro resultados definidos en el DTO", () => {
    const outcomes: CoverageOutcomeDto[] = [
      { outcome: "covered" },
      {
        outcome: "deficit",
        amount: {
          numeratorMinor: "10000",
          denominator: "3",
          roundedMinor: "3333",
          currencyCode: "ARS",
        },
      },
      { outcome: "incompatible_currencies" },
      { outcome: "zero_expenses" },
    ];

    expect(outcomes.map((outcome) => outcome.outcome)).toEqual([
      "covered",
      "deficit",
      "incompatible_currencies",
      "zero_expenses",
    ]);
  });
});

describe("tema API", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("getTheme invoca get_theme", async () => {
    mockedInvoke.mockResolvedValue("dark");

    await expect(getTheme()).resolves.toBe("dark");
    expect(mockedInvoke).toHaveBeenCalledWith("get_theme", undefined);
  });

  it("setTheme invoca set_theme con el valor", async () => {
    mockedInvoke.mockResolvedValue("light");

    await expect(setTheme("light")).resolves.toBe("light");
    expect(mockedInvoke).toHaveBeenCalledWith("set_theme", { value: "light" });
  });

  it("lee y guarda la preferencia de sonido", async () => {
    mockedInvoke.mockResolvedValue(false);

    await expect(getSoundEnabled()).resolves.toBe(false);
    expect(mockedInvoke).toHaveBeenCalledWith("get_sound_enabled", undefined);
    await expect(setSoundEnabled(false)).resolves.toBe(false);
    expect(mockedInvoke).toHaveBeenCalledWith("set_sound_enabled", { enabled: false });
  });

  it("openTerminal invoca open_terminal sin argumentos", async () => {
    mockedInvoke.mockResolvedValue(null);

    await expect(openTerminal()).resolves.toBeNull();
    expect(mockedInvoke).toHaveBeenCalledWith("open_terminal", undefined);
  });
});

describe("servicios API", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("createService invoca create_service con el input", async () => {
    mockedInvoke.mockResolvedValue(record);

    await expect(createService(createInput)).resolves.toEqual(record);
    expect(mockedInvoke).toHaveBeenCalledWith("create_service", {
      input: createInput,
    });
  });

  it("updateService invoca update_service con id e input", async () => {
    mockedInvoke.mockResolvedValue(record);

    await expect(updateService(record.id, updateInput)).resolves.toEqual(
      record,
    );
    expect(mockedInvoke).toHaveBeenCalledWith("update_service", {
      id: record.id,
      input: updateInput,
    });
  });

  it("deleteService invoca delete_service con la confirmación", async () => {
    mockedInvoke.mockResolvedValue({ outcome: "cancelled", id: record.id });

    await expect(deleteService(record.id, false)).resolves.toEqual({
      outcome: "cancelled",
      id: record.id,
    });
    expect(mockedInvoke).toHaveBeenCalledWith("delete_service", {
      id: record.id,
      confirmed: false,
    });
  });

  it("freezeService invoca freeze_service con el id", async () => {
    mockedInvoke.mockResolvedValue({ outcome: "already_frozen" });

    await expect(freezeService(record.id)).resolves.toEqual({
      outcome: "already_frozen",
    });
    expect(mockedInvoke).toHaveBeenCalledWith("freeze_service", {
      id: record.id,
    });
  });

  it("reactivateService invoca reactivate_service con el id", async () => {
    mockedInvoke.mockResolvedValue({ outcome: "reactivated" });

    await expect(reactivateService(record.id)).resolves.toEqual({
      outcome: "reactivated",
    });
    expect(mockedInvoke).toHaveBeenCalledWith("reactivate_service", {
      id: record.id,
    });
  });

  it("listFrozenServices invoca list_frozen_services sin argumentos", async () => {
    mockedInvoke.mockResolvedValue([record]);

    await expect(listFrozenServices()).resolves.toEqual([record]);
    expect(mockedInvoke).toHaveBeenCalledWith("list_frozen_services", undefined);
  });

  it("listActiveServices invoca list_active_services sin argumentos", async () => {
    mockedInvoke.mockResolvedValue([record]);

    await expect(listActiveServices()).resolves.toEqual([record]);
    expect(mockedInvoke).toHaveBeenCalledWith("list_active_services", undefined);
  });

  it("getServiceTotals conserva importes y fracciones como cadenas", async () => {
    const totals: ServiceTotalsDto = {
      ars: {
        totalCost: { minorUnits: "20000", currencyCode: "ARS" },
        userShare: {
          numeratorMinor: "20000",
          denominator: "3",
          roundedMinor: "6667",
          currencyCode: "ARS",
        },
      },
      usd: {
        totalCost: { minorUnits: "0", currencyCode: "USD" },
        userShare: {
          numeratorMinor: "0",
          denominator: "1",
          roundedMinor: "0",
          currencyCode: "USD",
        },
      },
    };
    mockedInvoke.mockResolvedValue(totals);

    await expect(getServiceTotals()).resolves.toEqual(totals);
    expect(mockedInvoke).toHaveBeenCalledWith("get_service_totals", undefined);
  });

  it("propaga CommandError con código, mensaje y campo", async () => {
    mockedInvoke.mockRejectedValue({
      code: "validation",
      message: "El costo no es válido.",
      field: "totalCost",
    });

    await expect(createService(createInput)).rejects.toMatchObject({
      name: "CommandError",
      code: "validation",
      message: "El costo no es válido.",
      field: "totalCost",
    });
    await expect(createService(createInput)).rejects.toBeInstanceOf(
      CommandError,
    );
  });
});

describe("inversiones API", () => {
  const exact = (minor: string): ExactMoneyDto => ({
    numeratorMinor: minor,
    denominator: "1",
    roundedMinor: minor,
    currencyCode: "ARS",
  });

  const investmentRecord: InvestmentSummaryDto = {
    record: {
      id: "00000000-0000-4000-8000-000000000001",
      month: "2026-03",
      currencyCode: "ARS",
      capital: { minorUnits: "36500", currencyCode: "ARS" },
      tna: "100,00",
      termDays: 365,
      taxes: { minorUnits: "6500", currencyCode: "ARS" },
      createdAt: "2026-11-23T12:00:00.000Z",
      updatedAt: "2026-11-23T12:00:00.000Z",
    },
    derived: {
      monthlyExpenses: {
        numeratorMinor: "10000",
        denominator: "1",
        roundedMinor: "10000",
        currencyCode: "ARS",
      },
      grossYield: exact("36500"),
      costs: exact("6500"),
      netYield: exact("30000"),
      coverage: { outcome: "deficit", amount: exact("5000") },
    },
  };

  const createInput: CreateInvestmentInputDto = {
    month: "2026-03",
    currencyCode: "ARS",
    capital: "365,00",
    tna: "100",
    termDays: "365",
    taxes: "65,00",
  };

  const updateInput: UpdateInvestmentInputDto = {
    capital: "730,00",
    tna: "100",
    termDays: "365",
    taxes: "65,00",
  };

  const serviceTotals: ServiceTotalsDto = {
    ars: {
      totalCost: { minorUnits: "10000", currencyCode: "ARS" },
      userShare: {
        numeratorMinor: "10000",
        denominator: "3",
        roundedMinor: "3333",
        currencyCode: "ARS",
      },
    },
    usd: {
      totalCost: { minorUnits: "0", currencyCode: "USD" },
      userShare: {
        numeratorMinor: "0",
        denominator: "1",
        roundedMinor: "0",
        currencyCode: "USD",
      },
    },
  };

  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("createInvestment invoca create_investment y conserva derivados", async () => {
    mockedInvoke.mockResolvedValue(investmentRecord);

    await expect(createInvestment(createInput)).resolves.toEqual(
      investmentRecord,
    );
    expect(mockedInvoke).toHaveBeenCalledWith("create_investment", {
      input: createInput,
    });
  });

  it("updateInvestment invoca update_investment con id e input", async () => {
    mockedInvoke.mockResolvedValue(investmentRecord);

    await expect(
      updateInvestment(investmentRecord.record.id, updateInput),
    ).resolves.toEqual(investmentRecord);
    expect(mockedInvoke).toHaveBeenCalledWith("update_investment", {
      id: investmentRecord.record.id,
      input: updateInput,
    });
  });

  it("listInvestmentsByMonth invoca list_investments_by_month con el mes", async () => {
    mockedInvoke.mockResolvedValue([investmentRecord]);

    await expect(listInvestmentsByMonth("2026-03")).resolves.toEqual([
      investmentRecord,
    ]);
    expect(mockedInvoke).toHaveBeenCalledWith("list_investments_by_month", {
      month: "2026-03",
    });
  });

  it("getMonthlySummary invoca get_monthly_summary y conserva el contrato", async () => {
    const summary: MonthlySummaryDto = {
      month: "2026-03",
      serviceTotals,
      investments: [investmentRecord],
    };
    mockedInvoke.mockResolvedValue(summary);

    await expect(getMonthlySummary("2026-03")).resolves.toEqual(summary);
    expect(mockedInvoke).toHaveBeenCalledWith("get_monthly_summary", {
      month: "2026-03",
    });
  });

  it("getAnnualSummary invoca get_annual_summary y conserva el contrato", async () => {
    const summary = {
      year: "2026",
      serviceTotals,
      months: Array.from({ length: 12 }, (_, index) => ({
        month: `2026-${String(index + 1).padStart(2, "0")}`,
        investments: index === 2 ? [investmentRecord] : [],
      })),
    };
    mockedInvoke.mockResolvedValue(summary);

    await expect(getAnnualSummary("2026")).resolves.toEqual(summary);
    expect(mockedInvoke).toHaveBeenCalledWith("get_annual_summary", {
      year: "2026",
    });
  });

  it("exportAnnualSummary invoca el comando y conserva cancelación", async () => {
    mockedInvoke.mockResolvedValue({ outcome: "cancelled" });

    await expect(exportAnnualSummary("2026")).resolves.toEqual({
      outcome: "cancelled",
    });
    expect(mockedInvoke).toHaveBeenCalledWith("export_annual_summary", {
      year: "2026",
    });
  });

  it("deleteInvestment invoca delete_investment con el identificador", async () => {
    mockedInvoke.mockResolvedValue(null);

    await deleteInvestment("inv-1");
    expect(mockedInvoke).toHaveBeenCalledWith("delete_investment", {
      id: "inv-1",
    });
  });

  it("clearAnnualInvestments invoca el comando y devuelve la cantidad eliminada", async () => {
    mockedInvoke.mockResolvedValue(3);

    await expect(clearAnnualInvestments("2026")).resolves.toBe(3);
    expect(mockedInvoke).toHaveBeenCalledWith("clear_annual_investments", {
      year: "2026",
    });
  });

  it("propaga CommandError con el campo de validación de inversiones", async () => {
    mockedInvoke.mockRejectedValue({
      code: "validation",
      message: "La moneda debe ser ARS o USD.",
      field: "currencyCode",
    });

    await expect(createInvestment(createInput)).rejects.toMatchObject({
      name: "CommandError",
      code: "validation",
      message: "La moneda debe ser ARS o USD.",
      field: "currencyCode",
    });
  });

  it("vista previa y tarifas invocan sus comandos", async () => {
    const rates = { commission: "1,8", marketFee: "0,045", vat: "21" };
    mockedInvoke.mockResolvedValue({});

    await previewInvestment(null, createInput);
    expect(mockedInvoke).toHaveBeenLastCalledWith("preview_investment", {
      id: null,
      input: createInput,
    });
    await getFeeRates("USD");
    expect(mockedInvoke).toHaveBeenLastCalledWith("get_fee_rates", {
      currencyCode: "USD",
    });
    await setFeeRates("ARS", rates);
    expect(mockedInvoke).toHaveBeenLastCalledWith("set_fee_rates", {
      currencyCode: "ARS",
      rates,
    });
  });
});
