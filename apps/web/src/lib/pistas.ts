import type { PistaSet } from '@escena/tipos';

/**
 * Lee la lista de canciones de un set, una por línea: "07:15 Resonancia - Catumare" o
 * "1:22:45 Intro – Catumare". `mala` es la primera línea que no se entiende.
 */
export function leerPistas(texto: string): {
  pistas: PistaSet[];
  mala: string | null;
} {
  const pistas: PistaSet[] = [];
  for (const cruda of texto.split('\n')) {
    const linea = cruda.trim();
    if (!linea) continue;
    const m =
      /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)\s+[-–—]?\s*(.+?)\s+[-–—]\s+(.+)$/.exec(
        linea,
      );
    if (!m) return { pistas, mala: linea };
    const [, h, min, s, titulo, artista] = m;
    pistas.push({
      desde: Number(h ?? 0) * 3600 + Number(min) * 60 + Number(s),
      titulo: titulo!,
      artista: artista!,
    });
  }
  return { pistas, mala: null };
}
