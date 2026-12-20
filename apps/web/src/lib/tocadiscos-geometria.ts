/**
 * Geometría del tocadiscos (coordenadas del SVG, viewBox 320 × 320).
 * El brazo gira alrededor de su pivote; la aguja recorre el disco desde el
 * surco exterior (inicio de la canción) hasta el interior (final).
 */
export const CENTRO_DISCO = { x: 150, y: 165 } as const;
export const PIVOTE_BRAZO = { x: 286, y: 52 } as const;
export const LARGO_BRAZO = 168;
export const RADIO_SURCO_EXTERIOR = 104;
export const RADIO_SURCO_INTERIOR = 50;
/** Ángulo de reposo: el brazo fuera del disco. */
export const ANGULO_REPOSO = 95;

const aRadianes = (grados: number) => (grados * Math.PI) / 180;

/** Distancia de la aguja al centro del disco cuando el brazo está en `grados`. */
function radioDeLaAguja(grados: number): number {
  const x = PIVOTE_BRAZO.x + LARGO_BRAZO * Math.cos(aRadianes(grados));
  const y = PIVOTE_BRAZO.y + LARGO_BRAZO * Math.sin(aRadianes(grados));
  return Math.hypot(x - CENTRO_DISCO.x, y - CENTRO_DISCO.y);
}

/**
 * Busca el ángulo (entre 90° y 180°) en el que la aguja queda a `radio` del centro.
 * Al girar en ese rango, la aguja se acerca al centro: la distancia baja.
 */
function anguloParaRadio(radio: number): number {
  let desde = 90;
  let hasta = 180;
  for (let i = 0; i < 40; i++) {
    const medio = (desde + hasta) / 2;
    if (radioDeLaAguja(medio) > radio) desde = medio;
    else hasta = medio;
  }
  return (desde + hasta) / 2;
}

export const ANGULO_INICIO = anguloParaRadio(RADIO_SURCO_EXTERIOR);
export const ANGULO_FIN = anguloParaRadio(RADIO_SURCO_INTERIOR);

const limitar = (valor: number, min: number, max: number) =>
  Math.min(max, Math.max(min, valor));

/** Progreso de la canción (0 a 1) → ángulo del brazo. */
export function anguloParaProgreso(progreso: number): number {
  const p = limitar(Number.isFinite(progreso) ? progreso : 0, 0, 1);
  return ANGULO_INICIO + p * (ANGULO_FIN - ANGULO_INICIO);
}

/** Punto donde está el puntero (coordenadas del SVG) → progreso (0 a 1) al arrastrar la aguja. */
export function progresoParaPunto(x: number, y: number): number {
  const grados =
    (Math.atan2(y - PIVOTE_BRAZO.y, x - PIVOTE_BRAZO.x) * 180) / Math.PI;
  const normalizado = grados < 0 ? grados + 360 : grados;
  return limitar(
    (normalizado - ANGULO_INICIO) / (ANGULO_FIN - ANGULO_INICIO),
    0,
    1,
  );
}

/** Recorta un texto para la etiqueta del vinilo. */
export function recortar(texto: string, maximo: number): string {
  return texto.length <= maximo
    ? texto
    : `${texto.slice(0, maximo - 1).trimEnd()}…`;
}

export const _paraPruebas = { radioDeLaAguja };
