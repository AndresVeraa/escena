/**
 * Un lado del disco: todas las canciones de un lanzamiento, una tras otra.
 * El audio sigue yendo canción por canción; esto solo dice dónde cae cada una
 * en el disco (la aguja avanza con el tiempo de todo el lado).
 *
 * Por ahora todo el lanzamiento va en un solo lado (voltear al lado B queda para después).
 */
export type Pista = { id: string; duracionSegundos: number };

const limitar = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

export type Lado = ReturnType<typeof crearLado>;

export function crearLado(pistas: readonly Pista[]) {
  const inicios: number[] = [];
  let total = 0;
  for (const p of pistas) {
    inicios.push(total);
    total += Math.max(0, p.duracionSegundos);
  }
  const fraccion = (segundos: number) =>
    total > 0 ? limitar(segundos / total, 0, 1) : 0;

  return {
    total,
    /** Dónde empieza cada canción, de 0 (borde) a 1 (final del lado). */
    inicios: inicios.map(fraccion),
    /**
     * Los anillos lisos que separan una canción de la siguiente: uno antes de
     * cada canción salvo la primera.
     */
    anillos: inicios.slice(1).map(fraccion),
    /** Posición en el lado de la canción `indice`, en el segundo `segundos`. */
    progreso(indice: number, segundos: number) {
      const pista = pistas[indice];
      if (!pista) return 0;
      const dentro = limitar(
        Number.isFinite(segundos) ? segundos : 0,
        0,
        pista.duracionSegundos,
      );
      return fraccion(inicios[indice]! + dentro);
    },
    /** Qué canción suena en una posición del lado, y en qué segundo. */
    pistaEn(progreso: number): { indice: number; segundos: number } {
      if (pistas.length === 0) return { indice: -1, segundos: 0 };
      const t = limitar(progreso, 0, 1) * total;
      let indice = 0;
      for (let i = 0; i < pistas.length; i++) if (inicios[i]! <= t) indice = i;
      return {
        indice,
        segundos: limitar(
          t - inicios[indice]!,
          0,
          pistas[indice]!.duracionSegundos,
        ),
      };
    },
  };
}
