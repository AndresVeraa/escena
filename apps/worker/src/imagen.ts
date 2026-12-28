import sharp from 'sharp';
import type { ResultadoAudio } from '@escena/tipos';
import { ArchivoInvalido } from './errores.ts';
import { formatoDeImagen } from './formatos.ts';

// Solo se pueden abrir estos tres formatos: ni SVG (que puede traer enlaces) ni ningún otro.
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
  operation: [
    'VipsForeignLoadJpeg',
    'VipsForeignLoadPng',
    'VipsForeignLoadWebp',
  ],
});
sharp.cache(false);
sharp.concurrency(2);

const LADO_MAXIMO = 1600;
const PIXELES_MAXIMOS = 60_000_000;
type Colores = NonNullable<ResultadoAudio['colores']>;

/** La deja en WebP, derecha y sin metadatos: ni ubicación, ni cámara, ni fecha. */
export async function procesarImagen(original: Buffer): Promise<{
  webp: Buffer;
  ancho: number;
  alto: number;
  colores: Colores;
}> {
  if (!formatoDeImagen(original)) throw new ArchivoInvalido('formato');
  try {
    const { data, info } = await sharp(original, {
      limitInputPixels: PIXELES_MAXIMOS,
    })
      .rotate()
      .resize({
        width: LADO_MAXIMO,
        height: LADO_MAXIMO,
        fit: 'inside',
        withoutEnlargement: true,
      })
      // Sin keepMetadata, sharp no copia ningún metadato.
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
    return {
      webp: data,
      ancho: info.width,
      alto: info.height,
      colores: await coloresDe(data),
    };
  } catch {
    throw new ArchivoInvalido('formato');
  }
}

/** Los dos colores que más pesan, lejos entre sí, para el degradado del artista. */
async function coloresDe(webp: Buffer): Promise<Colores> {
  const { data } = await sharp(webp)
    .resize(64, 64, { fit: 'fill' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  // 24 tonos de 15 grados. Pesa más lo saturado; el blanco y el negro casi no cuentan.
  const tonos = Array.from({ length: 24 }, () => ({ peso: 0, sat: 0 }));
  for (let i = 0; i + 2 < data.length; i += 3) {
    const [h, s, l] = aHsl(data[i]!, data[i + 1]!, data[i + 2]!);
    const peso = s * (1 - Math.abs(2 * l - 1)) + 0.0001;
    const t = tonos[Math.floor(h / 15) % 24]!;
    t.peso += peso;
    t.sat += s * peso;
  }
  const mayor = (lejosDe?: number) => {
    let mejor = -1;
    tonos.forEach((t, i) => {
      const d = lejosDe === undefined ? 12 : Math.abs(i - lejosDe);
      if (
        Math.min(d, 24 - d) >= (lejosDe === undefined ? 0 : 3) &&
        (mejor < 0 || t.peso > tonos[mejor]!.peso)
      )
        mejor = i;
    });
    return mejor;
  };
  const primero = mayor();
  const segundo = mayor(primero);
  // Oscuros a propósito: encima va texto claro.
  const color = (i: number, luz: number) => {
    const t = tonos[i]!;
    const sat = t.peso ? t.sat / t.peso : 0;
    return aHex(i * 15 + 7, Math.min(0.75, sat), luz);
  };
  const debil = tonos[segundo]!.peso < tonos[primero]!.peso * 0.08;
  return {
    primario: color(primero, 0.24),
    secundario: debil ? color(primero, 0.4) : color(segundo, 0.35),
  };
}

function aHsl(r: number, g: number, b: number): [number, number, number] {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h =
    max === x
      ? ((y - z) / d + 6) % 6
      : max === y
        ? (z - x) / d + 2
        : (x - y) / d + 4;
  return [h * 60, Math.min(1, s), l];
}

function aHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const canal = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${canal(0)}${canal(8)}${canal(4)}`.toUpperCase();
}
