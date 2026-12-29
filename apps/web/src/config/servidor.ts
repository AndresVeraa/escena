// Configuración que solo existe en el servidor de la web. Nunca llega al navegador.

/** Dirección interna de la API (sin barra final). */
export const API_URL = (process.env.API_URL ?? 'http://localhost:3001').replace(
  /\/$/,
  '',
);

/**
 * De dónde salen el audio y las fotos cuando están en R2 (para la CSP). En desarrollo
 * los sirve la propia web por /api.
 */
export const ORIGEN_ARCHIVOS = process.env.ORIGEN_ARCHIVOS ?? '';

/**
 * Qué ve en la portada quien no tiene sesión. En producción sigue "Muy pronto" hasta
 * que se decida abrir (PORTADA=abierta).
 */
export const PORTADA_ABIERTA =
  (process.env.PORTADA ??
    (process.env.NODE_ENV === 'production' ? 'muy-pronto' : 'abierta')) ===
  'abierta';

/**
 * Mientras la portada no abra, todo es una versión de prueba: lleva el aviso con "Contar una
 * falla" y los buscadores no la muestran.
 */
export const EN_PRUEBA = !PORTADA_ABIERTA;
