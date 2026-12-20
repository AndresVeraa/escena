import type { ManifiestoTocadiscos } from './manifiesto';

type Punto = { x: number; y: number };

const aRadianes = (g: number) => (g * Math.PI) / 180;
const aGrados = (r: number) => (r * 180) / Math.PI;
const limitar = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
/** Lleva un ángulo a (-180, 180]. */
const normalizar = (g: number) => {
  const r = ((g % 360) + 360) % 360;
  return r > 180 ? r - 360 : r;
};

export type GeometriaTocadiscos = ReturnType<typeof crearGeometria>;

/**
 * Geometría del brazo a partir del manifiesto. La aguja describe un arco alrededor
 * del pivote; el avance de la canción se traduce en la distancia de la aguja al
 * centro del disco (del surco exterior al interior, en línea recta con el tiempo,
 * como en un disco real de paso constante).
 */
export function crearGeometria(m: ManifiestoTocadiscos) {
  const { pivote, aguja } = m.brazo;
  const largo = Math.hypot(aguja.x - pivote.x, aguja.y - pivote.y);
  const anguloReposo = Math.atan2(aguja.y - pivote.y, aguja.x - pivote.x);

  /** Punta de la aguja con el brazo girado `angulo` grados. */
  const puntaEn = (angulo: number): Punto => {
    const a = anguloReposo + aRadianes(angulo);
    return {
      x: pivote.x + largo * Math.cos(a),
      y: pivote.y + largo * Math.sin(a),
    };
  };
  const radioEn = (angulo: number) => {
    const p = puntaEn(angulo);
    return Math.hypot(p.x - m.centro.x, p.y - m.centro.y);
  };

  /** Ángulo en que la aguja pasa más cerca del centro. Entre 0 y este, la distancia baja. */
  const anguloMasCercano = normalizar(
    aGrados(
      Math.atan2(m.centro.y - pivote.y, m.centro.x - pivote.x) - anguloReposo,
    ),
  );

  const anguloParaRadio = (radio: number): number => {
    let desde = 0;
    let hasta = anguloMasCercano;
    for (let i = 0; i < 40; i++) {
      const medio = (desde + hasta) / 2;
      if (radioEn(medio) > radio) desde = medio;
      else hasta = medio;
    }
    return (desde + hasta) / 2;
  };

  const { radioSurcoExterior: exterior, radioSurcoInterior: interior } =
    m.disco;
  const anguloInicio = anguloParaRadio(exterior);
  const anguloFin = anguloParaRadio(interior);
  /** Con el brazo por debajo de este ángulo, la aguja está fuera del disco. */
  const anguloBordeDisco = anguloParaRadio(m.disco.radio);

  const progresoParaAngulo = (angulo: number) =>
    limitar((exterior - radioEn(angulo)) / (exterior - interior), 0, 1);

  return {
    anguloMasCercano,
    anguloInicio,
    anguloFin,
    anguloBordeDisco,
    puntaEn,
    radioEn,
    anguloParaRadio,
    /** Progreso de la canción (0 a 1) → ángulo del brazo. */
    anguloParaProgreso: (progreso: number) =>
      anguloParaRadio(
        exterior -
          limitar(Number.isFinite(progreso) ? progreso : 0, 0, 1) *
            (exterior - interior),
      ),
    progresoParaAngulo,
    /** Ángulo que toma el brazo si la persona lo arrastra hasta un punto del lienzo. */
    anguloParaPunto: (x: number, y: number) =>
      limitar(
        normalizar(
          aGrados(Math.atan2(y - pivote.y, x - pivote.x) - anguloReposo),
        ),
        0,
        anguloFin,
      ),
    /** ¿La aguja queda sobre el disco con el brazo en este ángulo? */
    sobreElDisco: (angulo: number) => angulo > anguloBordeDisco,
  };
}

/** Recorta un texto para la etiqueta del vinilo. */
export function recortar(texto: string, maximo: number): string {
  return texto.length <= maximo
    ? texto
    : `${texto.slice(0, maximo - 1).trimEnd()}…`;
}
