import type { ServiceRecordDto } from "../../shared/api";
import {
  formatBillingDay,
  formatCard,
  formatExactMoney,
  formatMoney,
  formatOptional,
} from "./formatServiceDisplay";

/** Encabezados comunes a las tablas de activos y congelados. */
export function ServiceHeadings() {
  return (
    <thead>
      <tr>
        <th scope="col">Nombre</th>
        <th scope="col">Categoría</th>
        <th scope="col">Cobro</th>
        <th scope="col">Medio de pago</th>
        <th scope="col">Personas</th>
        <th scope="col">Costo total</th>
        <th scope="col">Mi parte</th>
        <th scope="col">Notas</th>
        <th scope="col">Acciones</th>
      </tr>
    </thead>
  );
}

/** Celdas de datos de un servicio, sin las acciones. */
export function ServiceCells({ service }: { service: ServiceRecordDto }) {
  return (
    <>
      <th scope="row">{service.name}</th>
      <td data-label="Categoría" className="cell-muted cell-category" title={service.category ?? undefined}>
        {formatOptional(service.category)}
      </td>
      <td data-label="Cobro" className="cell-muted">{formatBillingDay(service.billingDay)}</td>
      <td data-label="Medio de pago" className="cell-mono">{formatCard(service.cardLastFour)}</td>
      <td data-label="Personas" className="services-table__number">
        <span className="pill">{service.sharedPeopleCount}</span>
      </td>
      <td data-label="Costo total" className="services-table__number cell-muted">
        {formatMoney(service.totalCost)}
      </td>
      <td data-label="Mi parte" className="services-table__number cell-strong">
        {formatExactMoney(service.myShare)}
      </td>
      <td data-label="Notas" className="cell-muted cell-notes" title={service.notes ?? undefined}>
        {formatOptional(service.notes)}
      </td>
    </>
  );
}
