import type { InvestmentPreviewDto } from "../../shared/api";
import { formatExactMoney } from "../../shared/moneyDisplay";
import { formatTna } from "./formatInvestmentDisplay";

export function InvestmentPreview({ preview }: { preview: InvestmentPreviewDto }) {
  const { breakdown } = preview;
  const rows: [string, string][] = [
    ["Interés bruto", formatExactMoney(preview.grossYield)],
  ];

  if (breakdown) {
    const { commission, marketFee, vat } = breakdown.rates;
    rows.push(
      [`Comisión (${commission} % anual)`, formatExactMoney(breakdown.commission)],
      [`IVA de la comisión (${vat} %)`, formatExactMoney(breakdown.commissionVat)],
      [`Derechos (${marketFee} % cada 90 días)`, formatExactMoney(breakdown.marketFee)],
      [`IVA de los derechos (${vat} %)`, formatExactMoney(breakdown.marketFeeVat)],
    );
  }

  rows.push(
    ["Total de costos", formatExactMoney(preview.costs)],
    ["Interés neto", formatExactMoney(preview.netYield)],
    ["Total a recibir", formatExactMoney(preview.totalReceived)],
    ["TNA neta", preview.netTna === null ? "—" : formatTna(preview.netTna)],
  );

  return (
    <dl className="investment-preview" aria-label="Desglose">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
