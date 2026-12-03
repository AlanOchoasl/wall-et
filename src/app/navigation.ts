export type AppSectionId = "inicio" | "servicios" | "cauciones";

export type AppSection = {
  id: AppSectionId;
  label: string;
};

export const APP_SECTIONS: readonly AppSection[] = [
  { id: "inicio", label: "Inicio" },
  { id: "servicios", label: "Suscripciones y servicios" },
  { id: "cauciones", label: "Cauciones bursátiles" },
];

export function getSectionById(id: AppSectionId): AppSection {
  const section = APP_SECTIONS.find((candidate) => candidate.id === id);
  if (!section) {
    throw new Error(`Sección desconocida: ${id}`);
  }
  return section;
}
