/** Los términos de uso, tal como los entregue el abogado. */
export type Terminos = {
  /** Fecha del texto (AAAA-MM-DD). Se guarda con cada aceptación. */
  version: string;
  /** Texto exacto de la casilla. Debe incluir las palabras "términos de uso": serán el enlace. */
  casilla: string;
  apartados: { titulo: string; parrafos: string[] }[];
};

/**
 * Mientras sea null no hay página de términos ni casilla en el registro.
 *
 * Cuando llegue el texto, se reemplaza por { version, casilla, apartados }. Con eso solo:
 * aparece /terminos con sus enlaces, el registro pide la casilla (sin marcar) y la API
 * guarda la prueba de la aceptación. Pasos en docs/hito-5.md.
 */
export const TERMINOS: Terminos | null = null;
