import type { CancionEnCola } from './ReproductorProvider';

/**
 * ¿La canción `siguiente` sigue a `actual` en el mismo disco, sin hueco?
 * Pasa cuando las dos son del mismo lanzamiento y `siguiente` es la pista que
 * viene justo después. Entonces la aguja cruza el anillo sin levantarse y el
 * sonido no espera a que baje.
 */
export function esContinuacion(
  actual: CancionEnCola | undefined,
  siguiente: CancionEnCola | undefined,
): boolean {
  if (!actual || !siguiente) return false;
  if (actual.artista.slug !== siguiente.artista.slug) return false;
  if (actual.lanzamiento.id !== siguiente.lanzamiento.id) return false;
  const pistas = actual.lanzamiento.pistas;
  const posicion = pistas.findIndex((p) => p.id === actual.id);
  return posicion >= 0 && pistas[posicion + 1]?.id === siguiente.id;
}
