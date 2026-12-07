import type { AppStatus } from "../../shared/api";

type HomeScreenProps = {
  status: AppStatus | null;
  statusError: string | null;
  onNavigateServices: () => void;
  onNavigateCauciones: () => void;
};

export function HomeScreen({
  status,
  statusError,
  onNavigateServices,
  onNavigateCauciones,
}: HomeScreenProps) {
  return (
    <section className="home-screen" aria-labelledby="home-title">
      <div className="home-screen__intro panel">
        <p className="home-screen__eyebrow">Inicio</p>
        <h2 id="home-title">Tu espacio personal de finanzas</h2>
        <p className="home-screen__description">
          Wall-et reúne tus suscripciones y cauciones en un solo lugar para que
          puedas consultarlas y gestionarlas con claridad.
        </p>

        <div className="home-screen__actions" aria-label="Accesos a módulos">
          <button
            type="button"
            className="button button--primary"
            onClick={onNavigateServices}
          >
            Ir a Suscripciones y servicios
          </button>
          <button
            type="button"
            className="button button--secondary"
            onClick={onNavigateCauciones}
          >
            Ir a Cauciones bursátiles
          </button>
        </div>
      </div>

      <section className="panel home-screen__status" aria-label="Estado de la aplicación" aria-busy={!status && !statusError ? "true" : undefined}>
        <h3 className="home-screen__status-title">Estado de la aplicación</h3>

        {statusError ? <p className="feedback feedback--error" role="alert">{statusError}</p> : null}

        {status ? (
          <dl className="app-status">
            <div>
              <dt>Versión</dt>
              <dd>{status.version}</dd>
            </div>
            <div>
              <dt>Base de datos</dt>
              <dd>
                {status.databaseReady
                  ? `Lista (esquema ${status.schemaVersion})`
                  : "No disponible"}
              </dd>
            </div>
            <div>
              <dt>Moneda</dt>
              <dd>{status.currencyCode}</dd>
            </div>
          </dl>
        ) : null}

        {!status && !statusError ? <p className="feedback feedback--status" role="status">Cargando estado…</p> : null}
      </section>
    </section>
  );
}
