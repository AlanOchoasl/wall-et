import type { ServiceRecordDto } from "../../shared/api";
import { Icon } from "../../shared/Icon";
import {
  formatExactMoney,
  formatMoney,
  formatNotes,
  formatServiceStatus,
} from "./formatServiceDisplay";

type FrozenServicesTableProps = {
  services: ServiceRecordDto[];
  reactivatingId: string | null;
  onReactivate: (service: ServiceRecordDto) => void;
  onDelete: (service: ServiceRecordDto) => void;
};

export function FrozenServicesTable({
  services,
  reactivatingId,
  onReactivate,
  onDelete,
}: FrozenServicesTableProps) {
  return (
    <div className="services-table-scroll">
      <table
        className="services-table"
        aria-label="Servicios congelados"
        aria-busy={reactivatingId !== null ? "true" : undefined}
      >
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col">Moneda</th>
            <th scope="col">Costo total</th>
            <th scope="col">Cantidad de personas</th>
            <th scope="col">Mi parte</th>
            <th scope="col">Notas</th>
            <th scope="col">Estado</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {services.map((service) => (
            <tr key={service.id}>
              <th scope="row">{service.name}</th>
              <td className="cell-mono">{service.totalCost.currencyCode}</td>
              <td className="services-table__number cell-muted">
                {formatMoney(service.totalCost)}
              </td>
              <td className="services-table__number">
                <span className="pill">{service.sharedPeopleCount}</span>
              </td>
              <td className="services-table__number cell-strong">
                {formatExactMoney(service.myShare)}
              </td>
              <td className="cell-muted cell-notes">{formatNotes(service.notes)}</td>
              <td className="cell-mono">{formatServiceStatus(service.status)}</td>
              <td>
                <div className="services-table__actions">
                  <button
                    type="button"
                    className="icon-button"
                    title="Reactivar"
                    aria-label={`Reactivar ${service.name}`}
                    aria-busy={reactivatingId === service.id ? "true" : undefined}
                    disabled={reactivatingId !== null}
                    onClick={() => onReactivate(service)}
                  >
                    <Icon name="restore" />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button--danger"
                    title="Eliminar"
                    aria-label={`Eliminar ${service.name}`}
                    disabled={reactivatingId !== null}
                    onClick={() => onDelete(service)}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
