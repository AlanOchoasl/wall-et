import type { ServiceRecordDto } from "../../shared/api";
import { Icon } from "../../shared/Icon";
import {
  formatExactMoney,
  formatMoney,
  formatNotes,
  formatServiceStatus,
} from "./formatServiceDisplay";

type ActiveServicesTableProps = {
  services: ServiceRecordDto[];
  freezingId: string | null;
  onEdit: (service: ServiceRecordDto) => void;
  onFreeze: (service: ServiceRecordDto) => void;
  onDelete: (service: ServiceRecordDto) => void;
};

export function ActiveServicesTable({
  services,
  freezingId,
  onEdit,
  onFreeze,
  onDelete,
}: ActiveServicesTableProps) {
  return (
    <div className="services-table-scroll">
      <table
        className="services-table"
        aria-label="Servicios activos"
        aria-busy={freezingId !== null ? "true" : undefined}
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
                    title="Editar"
                    aria-label={`Editar ${service.name}`}
                    disabled={freezingId !== null}
                    onClick={() => onEdit(service)}
                  >
                    <Icon name="edit" />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    title="Congelar"
                    aria-label={`Congelar ${service.name}`}
                    aria-busy={freezingId === service.id ? "true" : undefined}
                    disabled={freezingId !== null}
                    onClick={(event) => {
                      // El segundo clic de un doble clic puede caer en la fila
                      // que ocupa el lugar de la recién congelada.
                      if (event.detail <= 1) {
                        onFreeze(service);
                      }
                    }}
                  >
                    <Icon name="freeze" />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button--danger"
                    title="Eliminar"
                    aria-label={`Eliminar ${service.name}`}
                    disabled={freezingId !== null}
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
