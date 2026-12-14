import type { IconName } from "../shared/Icon";

export type AppSectionId = "inicio" | "movimientos" | "servicios" | "cauciones" | "cartera" | "dividir";

export type AppSection = {
  id: AppSectionId;
  label: string;
  /** Nombre visible en el menú expandido. */
  shortLabel: string;
  icon: IconName;
};

export const APP_SECTIONS: readonly AppSection[] = [
  { id: "inicio", label: "Inicio", shortLabel: "Inicio", icon: "home" },
  { id: "movimientos", label: "Movimientos", shortLabel: "Movimientos", icon: "movements" },
  {
    id: "servicios",
    label: "Suscripciones y servicios",
    shortLabel: "Suscripciones",
    icon: "services",
  },
  {
    id: "cauciones",
    label: "Cauciones bursátiles",
    shortLabel: "Cauciones",
    icon: "investments",
  },
  {
    id: "cartera",
    label: "Cartera InvertirOnline",
    shortLabel: "Cartera IOL",
    icon: "portfolio",
  },
  {
    id: "dividir",
    label: "Dividir gastos",
    shortLabel: "Dividir gastos",
    icon: "split",
  },
];

export function getSectionById(id: AppSectionId): AppSection {
  const section = APP_SECTIONS.find((candidate) => candidate.id === id);
  if (!section) {
    throw new Error(`Sección desconocida: ${id}`);
  }
  return section;
}
