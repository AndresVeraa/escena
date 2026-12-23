/**
 * Momento en que se pidió abrir el reproductor grande (el toque, no cuando React lo
 * dibuja). Con él, el aparato aparece a los 350 ms del toque aunque el diálogo tarde
 * en abrirse. Es un dato de la interfaz de este equipo, no estado de la reproducción.
 */
let pedidoEn: number | null = null;

export function marcarApertura() {
  pedidoEn = performance.now();
}

/** Milisegundos desde el toque que abrió el reproductor (0 si no se sabe). */
export function msDesdeApertura(): number {
  if (pedidoEn === null) return 0;
  const ms = performance.now() - pedidoEn;
  // Una marca vieja (más de 2 s) no corresponde a esta apertura.
  return ms > 2000 ? 0 : ms;
}
