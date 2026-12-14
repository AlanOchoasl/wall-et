import { invokeCommand } from "./commands";

export type CurrencyCode = "ARS" | "USD";

export type ServiceStatusDto = "active" | "frozen";

export type MoneyDto = {
  minorUnits: string;
  currencyCode: CurrencyCode;
};

export type ExactMoneyDto = {
  numeratorMinor: string;
  denominator: string;
  /** Centavos redondeados por el backend, solo para mostrar (D-028). */
  roundedMinor: string;
  currencyCode: CurrencyCode;
};

/** Datos opcionales de un servicio (D-045). */
export type ServiceDetailsDto = {
  category: string | null;
  billingDay: number | null;
  /** Solo los últimos cuatro dígitos; nunca el número completo. */
  cardLastFour: string | null;
};

export type ServiceRecordDto = ServiceDetailsDto & {
  id: string;
  name: string;
  totalCost: MoneyDto;
  myShare: ExactMoneyDto;
  sharedPeopleCount: number;
  notes: string | null;
  status: ServiceStatusDto;
  createdAt: string;
  updatedAt: string;
};

export type CreateServiceInputDto = ServiceDetailsDto & {
  name: string;
  totalCost: string;
  currencyCode: CurrencyCode;
  sharedPeopleCount: number;
  notes?: string | null;
};

export type UpdateServiceInputDto = ServiceDetailsDto & {
  name: string;
  totalCost: string;
  sharedPeopleCount: number;
  notes?: string | null;
};

export type DeleteServiceResultDto = {
  outcome: "deleted" | "cancelled";
  id: string;
};

export type ServiceMutationResultDto = {
  outcome: "frozen" | "already_frozen" | "reactivated" | "already_active";
};

export type CurrencyServiceTotalsDto = {
  totalCost: MoneyDto;
  userShare: ExactMoneyDto;
};

export type ServiceTotalsDto = {
  ars: CurrencyServiceTotalsDto;
  usd: CurrencyServiceTotalsDto;
};

export type DistributionItemDto = {
  id: string;
  name: string;
  /** Décimas de punto porcentual, para el ancho de la barra. */
  perMille: number;
  percentage: string;
};

export type ServiceOverviewDto = {
  ars: DistributionItemDto[];
  usd: DistributionItemDto[];
  nextBilling: {
    day: number;
    services: { name: string; myShare: ExactMoneyDto }[];
  } | null;
  categories: string[];
};

export type CoverageOutcomeDto =
  | { outcome: "covered" }
  | { outcome: "deficit"; amount: ExactMoneyDto }
  | { outcome: "incompatible_currencies" }
  | { outcome: "zero_expenses" };

export type InvestmentRecordDto = {
  id: string;
  month: string;
  currencyCode: CurrencyCode;
  capital: MoneyDto;
  tna: string;
  termDays: number;
  /** Costo real cargado a mano; nulo cuando se calcula con las tarifas. */
  taxes: MoneyDto | null;
  createdAt: string;
  updatedAt: string;
};

export type InvestmentDerivedDto = {
  monthlyExpenses: ExactMoneyDto;
  grossYield: ExactMoneyDto;
  costs: ExactMoneyDto;
  netYield: ExactMoneyDto;
  coverage: CoverageOutcomeDto;
};

/** Porcentajes como texto: "1,80", "0,045". */
export type FeeRatesDto = {
  commission: string;
  marketFee: string;
  vat: string;
};

export type CurrentFeeRatesDto = {
  rates: FeeRatesDto;
  verified: boolean;
};

export type InvestmentPreviewDto = {
  grossYield: ExactMoneyDto;
  breakdown: {
    rates: FeeRatesDto;
    commission: ExactMoneyDto;
    commissionVat: ExactMoneyDto;
    marketFee: ExactMoneyDto;
    marketFeeVat: ExactMoneyDto;
  } | null;
  costs: ExactMoneyDto;
  netYield: ExactMoneyDto;
  totalReceived: ExactMoneyDto;
  netTna: string | null;
};

export type InvestmentSummaryDto = {
  record: InvestmentRecordDto;
  derived: InvestmentDerivedDto;
};

export type MonthlySummaryDto = {
  month: string;
  serviceTotals: ServiceTotalsDto;
  investments: InvestmentSummaryDto[];
};

/** Cauciones en pesos de un mes frente a los gastos (D-044). */
export type MonthResultDto = {
  netYield: ExactMoneyDto;
  coverage: CoverageOutcomeDto;
  /** Neto menos gastos; nulo cuando la cobertura no emite veredicto. */
  balance: ExactMoneyDto | null;
};

export type AnnualMonthSummaryDto = {
  month: string;
  result: MonthResultDto | null;
  investments: InvestmentSummaryDto[];
};

export type AnnualSummaryDto = {
  year: string;
  serviceTotals: ServiceTotalsDto;
  /** TNA ponderada por capital; nula sin cauciones en pesos. */
  averageTna: string | null;
  months: AnnualMonthSummaryDto[];
};

export type ExportAnnualSummaryResultDto =
  | { outcome: "exported"; path: string }
  | { outcome: "cancelled" };

export type CreateInvestmentInputDto = {
  month: string;
  currencyCode: CurrencyCode;
  capital: string;
  tna: string;
  termDays: string;
  taxes: string | null;
};

export type UpdateInvestmentInputDto = {
  capital: string;
  tna: string;
  termDays: string;
  taxes: string | null;
};

export type AppStatus = {
  appName: string;
  version: string;
  databaseReady: boolean;
  schemaVersion: number;
  currencyCode: string;
};

export type ThemePreference = "dark" | "light";

export type PaymentInput = {
  name: string;
  amount: string;
  concept: string | null;
};

export type SplitPosition = "creditor" | "debtor" | "settled";

export type ParticipantDto = PaymentInput & {
  paid: MoneyDto;
  balance: ExactMoneyDto;
  position: SplitPosition;
};

export type ExpenseSplitDto = {
  participants: ParticipantDto[];
  total: MoneyDto;
  share: ExactMoneyDto;
  transfers: { from: string; to: string; amount: MoneyDto }[];
};

export function splitExpenses(
  payments: PaymentInput[],
): Promise<ExpenseSplitDto> {
  return invokeCommand<ExpenseSplitDto>("split_expenses", { payments });
}

export function getAppStatus(): Promise<AppStatus> {
  return invokeCommand<AppStatus>("get_app_status");
}

export function getTheme(): Promise<ThemePreference> {
  return invokeCommand<ThemePreference>("get_theme");
}

export function setTheme(value: ThemePreference): Promise<ThemePreference> {
  return invokeCommand<ThemePreference>("set_theme", { value });
}

/** InvertirOnline, solo lectura (D-055). */
export type IolStatusDto = { connected: boolean; remembered: boolean };
export type IolCurrencyBalanceDto = {
  available: ExactMoneyDto;
  /** Disponible a 24, 48 y 72 horas según IOL (D-056). */
  availableLater: { term: string; amount: ExactMoneyDto }[];
  committed: ExactMoneyDto | null;
  total: ExactMoneyDto | null;
};
export type IolBalancesDto = {
  ars: IolCurrencyBalanceDto | null;
  usd: IolCurrencyBalanceDto | null;
};
export type RepoRateDto = {
  termDays: number;
  dueDate: string;
  /** TNA con coma, "40,50". */
  lenderRate: string | null;
  borrowerRate: string | null;
  /** La TNA de colocador alcanza el aviso del usuario (D-056). */
  aboveAlert?: boolean;
};

/** Cartera, operaciones y aviso de tasa de IOL (D-056). */
export type IolValuation = "ARS" | "MEP";
export type IolPositionDto = {
  symbol: string;
  name: string;
  kind: string;
  quantity: string | null;
  price: ExactMoneyDto | null;
  averageCost: ExactMoneyDto | null;
  profitLoss: ExactMoneyDto | null;
  profitLossPercent: string | null;
  weightPercent: string | null;
  /** Signo de la ganancia o pérdida (D-058). */
  trend: "gain" | "loss" | null;
};
/** Posiciones de un mismo instrumento con su parte de la cartera (D-058). */
export type IolPortfolioGroupDto = {
  label: string;
  /** Color de la paleta categórica, de 0 a 7. */
  color: number;
  weightPercent: string;
  /** Inicio y largo del arco del anillo, sobre 100. */
  arcStart: string;
  arcLength: string;
  positions: IolPositionDto[];
};
export type IolPortfolioDto = {
  valuation: IolValuation;
  total: ExactMoneyDto;
  groups: IolPortfolioGroupDto[];
  mepRate: ExactMoneyDto | null;
  mepDate: string | null;
  /** La cotización sale de la valuación de IOL en pesos y en MEP. */
  mepImplied: boolean;
};
export type IolRepoActivityDto = {
  id: string;
  kind: string;
  tradeDate: string;
  settlementDate: string;
  netAmount: ExactMoneyDto | null;
  commission: ExactMoneyDto | null;
  vat: ExactMoneyDto | null;
  other: ExactMoneyDto | null;
  status: string;
};
export type IolRateAlertDto = { enabled: boolean; threshold: string };
/** Valores de una caución real de IOL, listos para el formulario (D-057). */
export type InvestmentDraftDto = {
  month: string;
  currencyCode: CurrencyCode;
  capital: string;
  tna: string;
  termDays: string;
  taxes: string;
};
export type IolRepoCaucionDto = {
  startDate: string;
  dueDate: string | null;
  termDays: number | null;
  capital: ExactMoneyDto;
  tna: string | null;
  grossInterest: ExactMoneyDto | null;
  costs: ExactMoneyDto | null;
  netInterest: ExactMoneyDto | null;
  draft: InvestmentDraftDto | null;
};

export function iolRepoCauciones(month: string): Promise<IolRepoCaucionDto[]> {
  return invokeCommand<IolRepoCaucionDto[]>("iol_repo_cauciones", { month });
}

export function iolPortfolio(valuation: IolValuation): Promise<IolPortfolioDto> {
  return invokeCommand<IolPortfolioDto>("iol_portfolio", { valuation });
}

export function iolRepoActivities(month: string): Promise<IolRepoActivityDto[]> {
  return invokeCommand<IolRepoActivityDto[]>("iol_repo_activities", { month });
}

export function getIolRateAlert(): Promise<IolRateAlertDto> {
  return invokeCommand<IolRateAlertDto>("get_iol_rate_alert");
}

export function setIolRateAlert(enabled: boolean, threshold: string): Promise<IolRateAlertDto> {
  return invokeCommand<IolRateAlertDto>("set_iol_rate_alert", { enabled, threshold });
}

export function iolCheckRateAlert(): Promise<RepoRateDto[]> {
  return invokeCommand<RepoRateDto[]>("iol_check_rate_alert");
}

export function iolStatus(): Promise<IolStatusDto> {
  return invokeCommand<IolStatusDto>("iol_status");
}

export function iolConnect(username: string, password: string, remember: boolean): Promise<IolStatusDto> {
  return invokeCommand<IolStatusDto>("iol_connect", { username, password, remember });
}

export function iolDisconnect(): Promise<IolStatusDto> {
  return invokeCommand<IolStatusDto>("iol_disconnect");
}

export function iolBalances(): Promise<IolBalancesDto> {
  return invokeCommand<IolBalancesDto>("iol_balances");
}

export function iolRepoRates(currency: CurrencyCode): Promise<RepoRateDto[]> {
  return invokeCommand<RepoRateDto[]>("iol_repo_rates", { currency });
}

export type MovementKind = "income" | "expense";

export type MovementInputDto = {
  kind: MovementKind;
  amount: string;
  currencyCode: CurrencyCode;
  /** AAAA-MM-DD */
  date: string;
  category: string | null;
  description: string | null;
  cardId: string | null;
};

export type MovementDto = {
  id: string;
  kind: MovementKind;
  amount: MoneyDto;
  date: string;
  category: string | null;
  description: string | null;
  cardId: string | null;
};

export type FlowDto = { income: MoneyDto; expense: MoneyDto };
export type FlowsDto = { ars: FlowDto; usd: FlowDto };

export type MovementMonthDto = {
  month: string;
  /** Más recientes primero. */
  movements: MovementDto[];
  totals: FlowsDto;
  /** En pesos: cauciones + ingresos − mi parte de servicios − gastos (D-052). */
  result: { investments: ExactMoneyDto; services: ExactMoneyDto; total: ExactMoneyDto };
  cards: { cardId: string; flows: FlowsDto }[];
  categories: string[];
};

/** `hidden`: movimientos ocultos para simular el mes; no cuentan en el resumen (D-054). */
export function getMovementsMonth(month: string, hidden: string[] = []): Promise<MovementMonthDto> {
  return invokeCommand<MovementMonthDto>("get_movements_month", { month, hidden });
}

export function createMovement(input: MovementInputDto): Promise<MovementDto> {
  return invokeCommand<MovementDto>("create_movement", { input });
}

export function updateMovement(id: string, input: MovementInputDto): Promise<MovementDto> {
  return invokeCommand<MovementDto>("update_movement", { id, input });
}

export function deleteMovement(id: string): Promise<null> {
  return invokeCommand<null>("delete_movement", { id });
}

export type CardNetwork = "visa" | "mastercard";

export type DebitCardInputDto = {
  issuer: string;
  lastFour: string;
  network: CardNetwork;
  /** MM/AA */
  expiry: string;
  alias: string | null;
  cbu: string | null;
  color: string;
};

export type DebitCardDto = DebitCardInputDto & { id: string; expired: boolean };

export function listDebitCards(): Promise<DebitCardDto[]> {
  return invokeCommand<DebitCardDto[]>("list_debit_cards");
}

export function createDebitCard(input: DebitCardInputDto): Promise<DebitCardDto> {
  return invokeCommand<DebitCardDto>("create_debit_card", { input });
}

export function updateDebitCard(id: string, input: DebitCardInputDto): Promise<DebitCardDto> {
  return invokeCommand<DebitCardDto>("update_debit_card", { id, input });
}

export function deleteDebitCard(id: string): Promise<null> {
  return invokeCommand<null>("delete_debit_card", { id });
}

export function getSoundEnabled(): Promise<boolean> {
  return invokeCommand<boolean>("get_sound_enabled");
}

export function setSoundEnabled(enabled: boolean): Promise<boolean> {
  return invokeCommand<boolean>("set_sound_enabled", { enabled });
}

export function openTerminal(): Promise<null> {
  return invokeCommand<null>("open_terminal");
}

export function createService(
  input: CreateServiceInputDto,
): Promise<ServiceRecordDto> {
  return invokeCommand<ServiceRecordDto>("create_service", { input });
}

export function updateService(
  id: string,
  input: UpdateServiceInputDto,
): Promise<ServiceRecordDto> {
  return invokeCommand<ServiceRecordDto>("update_service", { id, input });
}

export function deleteService(
  id: string,
  confirmed: boolean,
): Promise<DeleteServiceResultDto> {
  return invokeCommand<DeleteServiceResultDto>("delete_service", {
    id,
    confirmed,
  });
}

export function freezeService(id: string): Promise<ServiceMutationResultDto> {
  return invokeCommand<ServiceMutationResultDto>("freeze_service", { id });
}

export function reactivateService(
  id: string,
): Promise<ServiceMutationResultDto> {
  return invokeCommand<ServiceMutationResultDto>("reactivate_service", { id });
}

export function listFrozenServices(): Promise<ServiceRecordDto[]> {
  return invokeCommand<ServiceRecordDto[]>("list_frozen_services");
}

export function listActiveServices(): Promise<ServiceRecordDto[]> {
  return invokeCommand<ServiceRecordDto[]>("list_active_services");
}

export function getServiceOverview(): Promise<ServiceOverviewDto> {
  return invokeCommand<ServiceOverviewDto>("get_service_overview");
}

export function getServiceTotals(): Promise<ServiceTotalsDto> {
  return invokeCommand<ServiceTotalsDto>("get_service_totals");
}

export function createInvestment(
  input: CreateInvestmentInputDto,
): Promise<InvestmentSummaryDto> {
  return invokeCommand<InvestmentSummaryDto>("create_investment", { input });
}

export function updateInvestment(
  id: string,
  input: UpdateInvestmentInputDto,
): Promise<InvestmentSummaryDto> {
  return invokeCommand<InvestmentSummaryDto>("update_investment", { id, input });
}

/** Calcula sin guardar; con `id`, usa las tarifas propias de esa caución. */
export function previewInvestment(
  id: string | null,
  input: CreateInvestmentInputDto,
): Promise<InvestmentPreviewDto> {
  return invokeCommand<InvestmentPreviewDto>("preview_investment", { id, input });
}

export function getFeeRates(
  currencyCode: CurrencyCode,
): Promise<CurrentFeeRatesDto> {
  return invokeCommand<CurrentFeeRatesDto>("get_fee_rates", { currencyCode });
}

export function setFeeRates(
  currencyCode: CurrencyCode,
  rates: FeeRatesDto,
): Promise<CurrentFeeRatesDto> {
  return invokeCommand<CurrentFeeRatesDto>("set_fee_rates", {
    currencyCode,
    rates,
  });
}

export function listInvestmentsByMonth(
  month: string,
): Promise<InvestmentSummaryDto[]> {
  return invokeCommand<InvestmentSummaryDto[]>("list_investments_by_month", {
    month,
  });
}

export function getMonthlySummary(month: string): Promise<MonthlySummaryDto> {
  return invokeCommand<MonthlySummaryDto>("get_monthly_summary", { month });
}

export function getAnnualSummary(year: string): Promise<AnnualSummaryDto> {
  return invokeCommand<AnnualSummaryDto>("get_annual_summary", { year });
}

export function exportAnnualSummary(
  year: string,
): Promise<ExportAnnualSummaryResultDto> {
  return invokeCommand<ExportAnnualSummaryResultDto>("export_annual_summary", {
    year,
  });
}

export function deleteInvestment(id: string): Promise<void> {
  return invokeCommand<void>("delete_investment", { id });
}

export function clearAnnualInvestments(year: string): Promise<number> {
  return invokeCommand<number>("clear_annual_investments", { year });
}
