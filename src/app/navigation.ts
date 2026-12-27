import type { IconName } from "../shared/Icon";
import { IS_WEB } from "../shared/platform";

export type AppSectionId = "inicio" | "movimientos" | "servicios" | "cauciones" | "cartera" | "dividir";

export type AppSection = {
  id: AppSectionId;
  label: string;
  /** Nombre visible en el menú expandido. */
  shortLabel: string;
  /** Nombre bajo el ícono en la barra inferior del celular. */
  tabLabel: string;
  icon: IconName;
};

const ALL_SECTIONS: readonly AppSection[] = [
  { id: "inicio", label: "Inicio", shortLabel: "Inicio", tabLabel: "Inicio", icon: "home" },
  { id: "movimientos", label: "Movimientos", shortLabel: "Movimientos", tabLabel: "Movimientos", icon: "movements" },
  {
    id: "servicios",
    label: "Suscripciones y servicios",
    shortLabel: "Suscripciones",
    tabLabel: "Servicios",
    icon: "services",
  },
  {
    id: "cauciones",
    label: "Cauciones bursátiles",
    shortLabel: "Cauciones",
    tabLabel: "Cauciones",
    icon: "investments",
  },
  {
    id: "cartera",
    label: "Cartera InvertirOnline",
    shortLabel: "Cartera IOL",
    tabLabel: "Cartera",
    icon: "portfolio",
  },
  {
    id: "dividir",
    label: "Dividir gastos",
    shortLabel: "Dividir gastos",
    tabLabel: "Dividir",
    icon: "split",
  },
];

export const APP_SECTIONS: readonly AppSection[] = ALL_SECTIONS.filter(
  (section) => !(IS_WEB && section.id === "cartera"),
);

export function getSectionById(id: AppSectionId): AppSection {
  const section = APP_SECTIONS.find((candidate) => candidate.id === id);
  if (!section) {
    throw new Error(`Sección desconocida: ${id}`);
  }
  return section;
}
