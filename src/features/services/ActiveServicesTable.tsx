import type { ServiceRecordDto } from "../../shared/api";
import { Icon } from "../../shared/Icon";
import { ServiceCells, ServiceHeadings } from "./ServiceCells";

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
        <ServiceHeadings />
        <tbody>
          {services.map((service, index) => (
            <tr key={service.id} data-color={index}>
              <ServiceCells service={service} />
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
