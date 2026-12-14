import { useEffect } from "react";

import { iolCheckRateAlert } from "../../shared/api";

/** Cada cuánto se revisan las tasas mientras la app está abierta. */
export const RATE_CHECK_INTERVAL_MS = 60_000;

/**
 * Revisa las tasas de caución en segundo plano. El backend muestra la
 * notificación de Windows cuando un plazo alcanza la TNA mínima (D-056).
 * Los errores se ignoran: sin conexión o sin aviso configurado no hace nada.
 */
export function RateAlertWatcher() {
  useEffect(() => {
    const check = () => {
      void iolCheckRateAlert().catch(() => undefined);
    };
    check();
    const timer = window.setInterval(check, RATE_CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  return null;
}
