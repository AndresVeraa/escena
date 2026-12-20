/**
 * Física de la cinta, sin dibujar nada. Medidas relativas: el radio del rollo lleno
 * de un casete normal mide 1.
 *
 * `x` es la posición de la cinta: la fracción que ya pasó al carrete derecho
 * (0 = toda en el izquierdo, al inicio del lado A). En el lado B, con
 * "auto-reverse", la cinta corre al revés: x = 1 − avance del lado.
 *
 * La cinta corre a velocidad constante, así que cada carrete gira más rápido
 * cuanto menos cinta tiene: el lleno va lento y el vacío rápido, y se invierten
 * a lo largo del lado.
 */

/** Vueltas por segundo del eje vacío mientras suena (un casete real anda cerca de 1). */
export const VUELTAS_EJE_SONANDO = 1.1;
/** Al adelantar o retroceder, el dibujo no gira más rápido que esto (más se ve borroso igual). */
export const VUELTAS_MAXIMAS_BOBINANDO = 7;

export type Rollo = {
  /** Radio del eje (donde empieza la cinta). */
  eje: number;
  /** Radio de un rollo con toda la cinta del lado. */
  lleno: number;
};

const limitar = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

/** Posición de la cinta para un lado y un avance dentro de él. */
export const posicionEnCinta = (lado: number, progreso: number) =>
  lado === 0 ? limitar(progreso, 0, 1) : 1 - limitar(progreso, 0, 1);

/** Radio de cada rollo de cinta: el área (cantidad de cinta) pasa de uno al otro. */
export function radios(x: number, r: Rollo) {
  const area = r.lleno ** 2 - r.eje ** 2;
  const p = limitar(x, 0, 1);
  return {
    izquierdo: Math.sqrt(r.eje ** 2 + (1 - p) * area),
    derecho: Math.sqrt(r.eje ** 2 + p * area),
  };
}

/**
 * Grados que gira cada carrete cuando la cinta se mueve `dx` en `dt` segundos,
 * para un lado que dura `duracion` segundos. Ambos carretes giran en el mismo
 * sentido: contrario al reloj mientras la cinta va a la derecha (lado A).
 */
export function giro(
  dx: number,
  dt: number,
  duracion: number,
  r: Rollo,
  x: number,
) {
  if (dx === 0 || duracion <= 0) return { izquierdo: 0, derecho: 0 };
  // A velocidad de reproducción (dx/dt = 1/duracion), el eje vacío da VUELTAS_EJE_SONANDO.
  const k = 360 * VUELTAS_EJE_SONANDO * r.eje * duracion;
  const { izquierdo, derecho } = radios(x, r);
  const tope =
    dt > 0 ? VUELTAS_MAXIMAS_BOBINANDO * 360 * dt : Number.POSITIVE_INFINITY;
  const angulo = (radio: number) =>
    -Math.sign(dx) * Math.min(tope, (k * Math.abs(dx)) / radio);
  return { izquierdo: angulo(izquierdo), derecho: angulo(derecho) };
}

/**
 * Lectura del contador mecánico. Como en los aparatos reales, cuenta las vueltas
 * del carrete derecho (una por vuelta), así que no avanza parejo con el tiempo:
 * al principio, con el rollo derecho delgado, sube más rápido.
 * Se pone en cero al meter el casete (x = 0).
 */
export function cuentaDelContador(x: number, duracion: number, r: Rollo) {
  // Vueltas totales del carrete derecho en todo el lado: 2·Ω·eje·T / (lleno + eje).
  const total =
    (2 * VUELTAS_EJE_SONANDO * r.eje * Math.max(0, duracion)) /
    (r.lleno + r.eje);
  const { derecho } = radios(x, r);
  return (total * (derecho - r.eje)) / (r.lleno - r.eje);
}

/**
 * Posición de cada rodillo del contador (0 a 10, donde 10 vuelve a ser 0).
 * Las unidades giran parejo; las decenas y centenas solo ruedan mientras la
 * cifra de la derecha pasa del 9 al 0, como en un contador de engranajes.
 */
export function rodillos(cuenta: number): [number, number, number] {
  const c = ((cuenta % 1000) + 1000) % 1000;
  const unidades = c % 10;
  const arrastre = (inferior: number) => Math.max(0, inferior - 9); // 0 a 1 entre el 9 y el 0
  const decenasBase = Math.floor(c / 10) % 10;
  const decenas = decenasBase + arrastre(unidades);
  const centenasBase = Math.floor(c / 100) % 10;
  const centenas = centenasBase + (decenasBase === 9 ? arrastre(unidades) : 0);
  return [centenas, decenas, unidades];
}
