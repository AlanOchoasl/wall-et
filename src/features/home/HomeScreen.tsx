import { useEffect, useState } from "react";

import {
  type AnnualSummaryDto,
  getAnnualSummary,
  getMovementsMonth,
  listActiveServices,
  type MovementMonthDto,
} from "../../shared/api";
import { Icon } from "../../shared/Icon";
import { IS_WEB } from "../../shared/platform";
import { DebitCards } from "../cards/DebitCards";
import { LatestMovements } from "../movements/LatestMovements";
import { IolBalance } from "../iol/IolBalance";
import { formatExactMoney, formatSignedMoney } from "../../shared/moneyDisplay";
import { currentMonthCode, formatMonthLabel } from "../investments/formatInvestmentDisplay";
import { pickReferenceMonth } from "../investments/InvestmentHighlights";

type Tone = "lime" | "success" | "error" | "muted";
type CardContent = { value: string; note: string; tone: Tone };

type HomeData = { summary: AnnualSummaryDto; activeServices: number; movements: MovementMonthDto };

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

/** Resultado del mes actual de Movimientos, en pesos (D-053). */
function monthResultCard(data: MovementMonthDto): CardContent {
  const { total } = data.result;
  const month = formatMonthLabel(data.month);
  if (total.roundedMinor.startsWith("-")) {
    return { value: formatSignedMoney(total), note: `Déficit: salió más de lo que entró · ${month}`, tone: "error" };
  }
  if (/^0*[1-9]/.test(total.roundedMinor)) {
    return { value: formatSignedMoney(total), note: `Superávit: entró más de lo que salió · ${month}`, tone: "success" };
  }
  return { value: formatExactMoney(total), note: `Sin diferencia: ni sobra ni falta · ${month}`, tone: "muted" };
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
  onNavigateServices: () => void;
  onNavigateCauciones: () => void;
  onNavigateMovements: () => void;
};

/** Inicio con accesos que resumen cada sección (D-050, D-053). */
export function HomeScreen({
  refreshToken,
  onNavigateServices,
  onNavigateCauciones,
  onNavigateMovements,
}: HomeScreenProps) {
  const [cardsVersion, setCardsVersion] = useState(0);
  const [data, setData] = useState<HomeData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const year = String(new Date().getFullYear());

    Promise.all([getAnnualSummary(year), listActiveServices(), getMovementsMonth(currentMonthCode())])
      .then(([summary, services, movements]) => {
        if (active) {
          setData({ summary, activeServices: services.length, movements });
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
        <HomeCard
          title="Resultado del mes"
          content={data ? monthResultCard(data.movements) : pending}
          onOpen={onNavigateMovements}
        />
      </ul>

      {IS_WEB ? null : <IolBalance refreshToken={refreshToken} />}

      <DebitCards onChange={() => setCardsVersion((value) => value + 1)} />

      <LatestMovements refreshToken={refreshToken} cardsVersion={cardsVersion} onViewAll={onNavigateMovements} />
    </section>
  );
}
