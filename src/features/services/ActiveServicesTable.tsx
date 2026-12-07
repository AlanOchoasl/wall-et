import type { ServiceRecordDto } from "../../shared/api";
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
              <td>{service.totalCost.currencyCode}</td>
              <td className="services-table__number">
                {formatMoney(service.totalCost)}
              </td>
              <td className="services-table__number">
                {service.sharedPeopleCount}
              </td>
              <td className="services-table__number">
                {formatExactMoney(service.myShare)}
              </td>
              <td>{formatNotes(service.notes)}</td>
              <td>{formatServiceStatus(service.status)}</td>
              <td>
                <div className="services-table__actions">
                  <button
                    type="button"
                    className="button button--secondary button--compact"
                    aria-label={`Editar ${service.name}`}
                    disabled={freezingId !== null}
                    onClick={() => onEdit(service)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="button button--secondary button--compact"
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
                    {freezingId === service.id ? "Congelando…" : "Congelar"}
                  </button>
                  <button
                    type="button"
                    className="button button--danger button--compact"
                    aria-label={`Eliminar ${service.name}`}
                    disabled={freezingId !== null}
                    onClick={() => onDelete(service)}
                  >
                    Eliminar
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
