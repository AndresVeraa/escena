import { colores, type NombreColor } from './tokens.js';

type Rgba = { r: number; g: number; b: number; a: number };

/** Convierte "#RRGGBB" o "rgba(r, g, b, a)" en componentes numéricos. */
export function leerColor(color: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex?.[1]) {
    const n = Number.parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgba =
    /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/i.exec(color);
  if (rgba) {
    return {
      r: Number(rgba[1]),
      g: Number(rgba[2]),
      b: Number(rgba[3]),
      a: rgba[4] === undefined ? 1 : Number(rgba[4]),
    };
  }
  throw new Error(`Color no reconocido: ${color}`);
}

/** Pinta un color semitransparente encima de uno opaco y devuelve el resultado. */
function mezclar(arriba: Rgba, abajo: Rgba): Rgba {
  const a = arriba.a;
  return {
    r: arriba.r * a + abajo.r * (1 - a),
    g: arriba.g * a + abajo.g * (1 - a),
    b: arriba.b * a + abajo.b * (1 - a),
    a: 1,
  };
}

function luminancia({ r, g, b }: Rgba): number {
  const canal = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/**
 * Relación de contraste WCAG entre un texto y su fondo.
 * Si el fondo es semitransparente (como `superficie`), se pinta encima del fondo base.
 */
export function relacionContraste(
  texto: string,
  fondo: string,
  fondoBase: string = colores.fondo,
): number {
  const base = leerColor(fondoBase);
  const fondoReal = mezclar(leerColor(fondo), base);
  const textoReal = mezclar(leerColor(texto), fondoReal);
  const [claro, oscuro] = [luminancia(textoReal), luminancia(fondoReal)].sort(
    (x, y) => y - x,
  ) as [number, number];
  return (claro + 0.05) / (oscuro + 0.05);
}

export type Combinacion = {
  texto: NombreColor;
  fondo: NombreColor;
  /** 4,5 para texto; 3 para íconos y elementos gráficos (WCAG 1.4.11). */
  minimo: 4.5 | 3;
  uso: string;
};

/** Combinaciones de color que se usan en la interfaz. Las pruebas exigen que todas cumplan su mínimo. */
export const combinaciones: Combinacion[] = [
  { texto: 'texto', fondo: 'fondo', minimo: 4.5, uso: 'Texto principal' },
  {
    texto: 'texto',
    fondo: 'superficie',
    minimo: 4.5,
    uso: 'Texto en tarjetas',
  },
  {
    texto: 'texto-secundario',
    fondo: 'fondo',
    minimo: 4.5,
    uso: 'Texto secundario',
  },
  {
    texto: 'texto-secundario',
    fondo: 'superficie',
    minimo: 4.5,
    uso: 'Texto secundario en tarjetas',
  },
  {
    texto: 'texto',
    fondo: 'campo',
    minimo: 4.5,
    uso: 'Texto escrito en un campo',
  },
  {
    texto: 'texto-secundario',
    fondo: 'campo',
    minimo: 4.5,
    uso: 'Texto de ejemplo en un campo',
  },
  {
    texto: 'sobre-accion',
    fondo: 'accion',
    minimo: 4.5,
    uso: 'Botón principal',
  },
  {
    texto: 'accion',
    fondo: 'fondo',
    minimo: 4.5,
    uso: 'Texto amarillo (píldora de lanzamiento)',
  },
  {
    texto: 'accion',
    fondo: 'superficie',
    minimo: 4.5,
    uso: 'Texto amarillo en tarjeta',
  },
  { texto: 'error', fondo: 'fondo', minimo: 4.5, uso: 'Mensaje de error' },
  {
    texto: 'error',
    fondo: 'superficie',
    minimo: 4.5,
    uso: 'Mensaje de error en tarjeta',
  },
  {
    texto: 'exito',
    fondo: 'superficie',
    minimo: 4.5,
    uso: 'Variación positiva en estadísticas',
  },
  {
    texto: 'sobre-hifi',
    fondo: 'hifi',
    minimo: 4.5,
    uso: 'Insignia "Sin pérdida"',
  },
  {
    texto: 'reaccion',
    fondo: 'fondo',
    minimo: 3,
    uso: 'Corazón y punto de notificación (ícono)',
  },
  {
    texto: 'texto-secundario',
    fondo: 'superficie',
    minimo: 3,
    uso: 'Borde de la casilla en una tarjeta',
  },
];
