import type {
  DistributionItemDto,
  ServiceOverviewDto,
  ServiceRecordDto,
} from "../../shared/api";

type ServiceDistributionProps = {
  overview: ServiceOverviewDto;
  services: ServiceRecordDto[];
};

/** Reparto de mi gasto entre los servicios activos, sin mezclar monedas. */
export function ServiceDistribution({
  overview,
  services,
}: ServiceDistributionProps) {
  const groups = [
    { label: "En pesos", items: overview.ars },
    { label: "En dólares", items: overview.usd },
  ].filter((group) => group.items.length > 0);

  // Misma posición que en la tabla, para que coincidan los colores.
  function colorOf(item: DistributionItemDto): number {
    return services.findIndex((service) => service.id === item.id);
  }

  if (groups.length === 0) {
    return null;
  }

  return (
    <section className="distribution" aria-labelledby="distribution-title">
      <h2 id="distribution-title">Distribución de mi gasto</h2>
      {groups.map((group) => (
        <div className="distribution__group" key={group.label}>
          {groups.length > 1 ? <h3>{group.label}</h3> : null}
          <div className="distribution__bar" aria-hidden="true">
            {group.items.map((item) => (
              <span
                key={item.id}
                data-color={colorOf(item)}
                style={{ flexGrow: item.perMille }}
                title={`${item.name}: ${item.percentage} %`}
              />
            ))}
          </div>
          <ul className="distribution__legend" aria-label={group.label}>
            {group.items.map((item) => (
              <li key={item.id} data-color={colorOf(item)}>
                {item.name} <strong>{item.percentage} %</strong>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
