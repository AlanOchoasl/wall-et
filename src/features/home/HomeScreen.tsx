import { useEffect, useState } from "react";

import {
  type AnnualSummaryDto,
  type ExpenseSplitDto,
  getAnnualSummary,
  listActiveServices,
} from "../../shared/api";
import { Icon } from "../../shared/Icon";
import { DebitCards } from "../cards/DebitCards";
import { LatestMovements } from "../movements/LatestMovements";
import { formatExactMoney, formatMoney, formatSignedMoney } from "../../shared/moneyDisplay";
import { formatMonthLabel } from "../investments/formatInvestmentDisplay";
import { pickReferenceMonth } from "../investments/InvestmentHighlights";

type Tone = "lime" | "success" | "error" | "muted";
type CardContent = { value: string; note: string; tone: Tone };

type HomeData = { summary: AnnualSummaryDto; activeServices: number };

const NO_DATA = "—";
const LOADING: CardContent = { value: NO_DATA, note: "Cargando…", tone: "muted" };

function servicesCard(data: HomeData): CardContent {
  const { ars, usd } = data.summary.serviceTotals;
  const dollars =
    usd.userShare.numeratorMinor === "0" ? null : `${formatExactMoney(usd.userShare)} en dólares`;
  const count = data.activeServices === 1 ? "1 servicio activo" : `${data.activeServices} servicios activos`;
  return {
    value: formatExactMoney(ars.userShare),
    note: ["Costo personal", count, dollars].filter(Boolean).join(" · "),
    tone: "lime",
  };
}

function investmentsCard(summary: AnnualSummaryDto): CardContent {
  const reference = pickReferenceMonth(summary);
  const result = reference?.result;
  if (!reference || !result) {
    return { value: NO_DATA, note: "Sin cauciones en pesos este año", tone: "muted" };
  }

  const month = formatMonthLabel(reference.month);
  if (!result.balance) {
    const reason =
      result.coverage.outcome === "zero_expenses" ? "Gastos en cero" : "Hay gastos en dólares";
    return { value: NO_DATA, note: `${reason} · ${month}`, tone: "muted" };
  }

  const covered = result.coverage.outcome === "covered";
  return {
    value: formatSignedMoney(result.balance),
    note: `${covered ? "Superávit: cubre los gastos" : "Déficit: no cubre los gastos"} · ${month}`,
    tone: covered ? "success" : "error",
  };
}

function splitCard(split: ExpenseSplitDto | null): CardContent {
  if (!split) {
    return { value: "Sin gastos", note: "Repartí un gasto en partes iguales", tone: "muted" };
  }
  const people = split.participants.length;
  return {
    value: formatExactMoney(split.share),
    note: `Por persona · ${people} ${people === 1 ? "persona" : "personas"} · Total ${formatMoney(split.total)}`,
    tone: "lime",
  };
}

function HomeCard({
  title,
  content,
  onOpen,
}: {
  title: string;
  content: CardContent;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="home-card"
        aria-label={`${title}: ${content.value}. ${content.note}`}
        onClick={onOpen}
      >
        <span className="home-card__header">
          <Icon name="arrow" />
          <span className="home-card__title">{title}</span>
        </span>
        <span className="home-card__value" data-tone={content.tone}>
          {content.value}
        </span>
        <span className="home-card__note">* {content.note}</span>
      </button>
    </li>
  );
}

type HomeScreenProps = {
  /** Cambia cada vez que se vuelve a Inicio, para mostrar datos al día. */
  refreshToken: number;
  split: ExpenseSplitDto | null;
  onNavigateServices: () => void;
  onNavigateCauciones: () => void;
  onNavigateSplit: () => void;
  onNavigateMovements?: () => void;
};

/** Inicio con accesos que resumen cada sección (D-050). */
export function HomeScreen({
  refreshToken,
  split,
  onNavigateServices,
  onNavigateCauciones,
  onNavigateSplit,
  onNavigateMovements = () => undefined,
}: HomeScreenProps) {
  const [cardsVersion, setCardsVersion] = useState(0);
  const [data, setData] = useState<HomeData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const year = String(new Date().getFullYear());

    Promise.all([getAnnualSummary(year), listActiveServices()])
      .then(([summary, services]) => {
        if (active) {
          setData({ summary, activeServices: services.length });
          setFailed(false);
        }
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      });

    return () => {
      active = false;
    };
  }, [refreshToken]);

  const unavailable: CardContent = { value: NO_DATA, note: "No se pudieron cargar los datos", tone: "muted" };
  const pending = failed ? unavailable : LOADING;

  return (
    <section className="home-screen" aria-labelledby="home-title">
      <div className="screen-title">
        <h1 id="home-title">Wall-et</h1>
        <p>Tu espacio personal de finanzas.</p>
      </div>

      <ul className="home-cards" aria-label="Secciones">
        <HomeCard
          title="Suscripciones y servicios"
          content={data ? servicesCard(data) : pending}
          onOpen={onNavigateServices}
        />
        <HomeCard
          title="Cauciones bursátiles"
          content={data ? investmentsCard(data.summary) : pending}
          onOpen={onNavigateCauciones}
        />
        <HomeCard title="Dividir gastos" content={splitCard(split)} onOpen={onNavigateSplit} />
      </ul>

      <DebitCards onChange={() => setCardsVersion((value) => value + 1)} />

      <LatestMovements refreshToken={refreshToken} cardsVersion={cardsVersion} onViewAll={onNavigateMovements} />
    </section>
  );
}
