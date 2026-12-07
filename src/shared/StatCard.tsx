type StatCardProps = {
  label: string;
  value: string;
  detail: string;
  dot: "lime" | "info" | "success" | "warning" | "error";
  /** Color de la cifra; sin valor usa el texto principal. */
  tone?: "success" | "error";
};

export function StatCard({ label, value, detail, dot, tone }: StatCardProps) {
  return (
    <div className="stat-card" data-dot={dot}>
      <dt className="stat-card__label">{label}</dt>
      <dd className="stat-card__value" data-tone={tone}>
        {value}
      </dd>
      <dd className="stat-card__detail">{detail}</dd>
    </div>
  );
}
