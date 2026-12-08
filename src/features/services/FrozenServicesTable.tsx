import type { ServiceRecordDto } from "../../shared/api";
import { Icon } from "../../shared/Icon";
import { ServiceCells, ServiceHeadings } from "./ServiceCells";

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
