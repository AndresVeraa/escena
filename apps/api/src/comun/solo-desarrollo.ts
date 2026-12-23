import type { Entorno } from '../config/entorno.js';

/**
 * Las piezas locales (base en una carpeta, bandeja de correos) NO sirven en producción:
 * no se comparten entre instancias ni tienen copias de seguridad. Si alguien intenta
 * arrancar así en producción, la API se niega (docs/plan-construccion.md).
 */
export function soloDesarrollo<T>(
  entorno: Entorno,
  que: string,
  crear: () => T,
): T {
  if (entorno.NODE_ENV === 'production') {
    throw new Error(
      `${que} es una versión solo para desarrollo. No se puede publicar así: conecta el servicio real.`,
    );
  }
  return crear();
}
