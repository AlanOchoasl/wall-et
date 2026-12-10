export const CARD_COLORS = [
  { id: "violet", label: "Violeta" },
  { id: "blue", label: "Azul" },
  { id: "sky", label: "Celeste" },
  { id: "teal", label: "Turquesa" },
  { id: "green", label: "Verde" },
  { id: "orange", label: "Naranja" },
  { id: "rose", label: "Rosa" },
  { id: "graphite", label: "Grafito" },
] as const;

export const KNOWN_ISSUERS = ["Brubank", "Lemon", "Mercado Pago", "Naranja X", "Ualá"];

const SUGGESTED: Record<string, string> = {
  brubank: "violet",
  lemon: "green",
  mercadopago: "sky",
  naranjax: "orange",
  uala: "blue",
};

/** Color sugerido para un banco conocido (D-051); el usuario puede cambiarlo. */
export function suggestCardColor(issuer: string): string | null {
  const key = issuer
    .normalize("NFD")
    .replace(/[\u0300-\u036f\s]/g, "")
    .toLowerCase();
  return SUGGESTED[key] ?? null;
}
