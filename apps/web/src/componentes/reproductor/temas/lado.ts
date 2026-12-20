/**
 * Un lado del soporte (disco o cinta): canciones de un lanzamiento, una tras otra.
 * El audio sigue yendo canción por canción; esto solo dice dónde cae cada una
 * en el soporte (la aguja o la cinta avanzan con el tiempo de todo el lado).
 *
 * El tocadiscos pone todo el lanzamiento en un solo lado (el lado B queda para
 * después); el casete parte los álbumes en lado A y lado B.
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

/**
 * Reparte las pistas en `cuantos` lados sin partir ninguna canción: el corte cae
 * entre las dos canciones que dejan los lados más parejos. Con una sola pista, o
 * si se pide un lado, todo va en el primero.
 */
export function dividirEnLados(
  pistas: readonly Pista[],
  cuantos: 1 | 2,
): Pista[][] {
  if (cuantos === 1 || pistas.length < 2) return [[...pistas]];
  const total = pistas.reduce((s, p) => s + Math.max(0, p.duracionSegundos), 0);
  let mejor = 1;
  let menorDiferencia = Infinity;
  let acumulado = 0;
  for (let corte = 1; corte < pistas.length; corte++) {
    acumulado += Math.max(0, pistas[corte - 1]!.duracionSegundos);
    const diferencia = Math.abs(total - 2 * acumulado);
    if (diferencia < menorDiferencia) {
      menorDiferencia = diferencia;
      mejor = corte;
    }
  }
  return [pistas.slice(0, mejor), pistas.slice(mejor)];
}
