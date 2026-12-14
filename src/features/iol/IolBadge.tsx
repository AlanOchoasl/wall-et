/** Marca los datos que vienen de InvertirOnline y no de lo que cargaste vos (D-056). */
export function IolBadge({ label = "IOL" }: { label?: string }) {
  return (
    <span className="iol-badge" title="Dato de InvertirOnline, solo lectura">
      {label}
    </span>
  );
}
