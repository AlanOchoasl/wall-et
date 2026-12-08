import type { AppStatus } from "../../shared/api";

type HomeScreenProps = {
  status: AppStatus | null;
  statusError: string | null;
  onNavigateServices: () => void;
  onNavigateCauciones: () => void;
  onNavigateSplit: () => void;
};

export function HomeScreen({
  status,
  statusError,
  onNavigateServices,
  onNavigateCauciones,
  onNavigateSplit,
}: HomeScreenProps) {
  return (
    <section className="home-screen" aria-labelledby="home-title">
      <div className="home-screen__intro panel">
        <h1 id="home-title">Tu espacio personal de finanzas</h1>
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
          <button
            type="button"
            className="button button--secondary"
            onClick={onNavigateSplit}
          >
            Ir a Dividir gastos
          </button>
        </div>
      </div>

      <section className="panel home-screen__status" aria-label="Estado de la aplicación" aria-busy={!status && !statusError ? "true" : undefined}>
        <h2 className="home-screen__status-title">Estado de la aplicación</h2>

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
