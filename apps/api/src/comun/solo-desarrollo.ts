import type { Entorno } from '../config/entorno.js';

/**
 * Las versiones en memoria NO sirven en producción: se borran al reiniciar y no se
 * comparten entre instancias. Si alguien intenta arrancar así en producción, la API
 * se niega (docs/decisiones.md).
 */
export function soloDesarrollo<T>(
  entorno: Entorno,
  que: string,
  crear: () => T,
): T {
  if (entorno.NODE_ENV === 'production') {
    throw new Error(
      `${que} está en memoria. No se puede publicar así: conéctalo a una base de datos real.`,
    );
  }
  return crear();
}
