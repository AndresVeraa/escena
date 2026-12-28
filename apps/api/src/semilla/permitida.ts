import type { Entorno } from '../config/entorno.js';

/**
 * Los datos de ejemplo traen cuentas con una contraseña que está en el código: solo pueden
 * ir a la base local. Se miran las dos cosas porque NODE_ENV vale "development" si falta:
 * olvidarlo en el servidor no puede bastar para llenar la base real.
 */
export function semillaPermitida(
  entorno: Pick<Entorno, 'NODE_ENV' | 'URL_BASE_DATOS'>,
): boolean {
  return entorno.NODE_ENV === 'development' && !entorno.URL_BASE_DATOS;
}
