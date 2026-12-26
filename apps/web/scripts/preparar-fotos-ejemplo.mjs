// Convierte las fotos del artista de ejemplo (diseno/fotos-ejemplo/) en las que usa la web
// (public/demo/*.webp). Uso: pnpm --filter @escena/web fotos:ejemplo
//
// Nombres que espera (jpg, jpeg, png, webp o avif):
//   encabezado.*            Foto del encabezado del perfil (horizontal, 1400 px de ancho o más).
//   portada-<lanzamiento>.* Portada de cada lanzamiento, por ejemplo portada-entre-rios.jpg.
//
// Salida: public/demo/encabezado.webp (hasta 2400 px de ancho) y
// public/demo/portada-<lanzamiento>.webp (1000 × 1000, recortada al centro).
// Se quitan todos los metadatos (EXIF, ubicación GPS, cámara), como pide docs/seguridad.md,
// después de girar la foto según su orientación.
// Al final sugiere los dos colores del degradado sacados de la portada.
import { mkdir, readdir, stat } from 'node:fs/promises';
import sharp from 'sharp';

const origen = new URL('../../../diseno/fotos-ejemplo/', import.meta.url);
const destino = new URL('../public/demo/', import.meta.url);
const archivo = (url) => url.pathname.replace(/^\/([A-Z]:)/, '$1');

const EXTENSIONES = /\.(jpe?g|png|webp|avif)$/i;
const TAMANO_MAXIMO = 30 * 1024 * 1024; // 30 MB por foto
const NOMBRE = /^(encabezado|portada-[a-z0-9-]+)\.[a-z]+$/i;
/** Medidas mínimas: más chicas se verían borrosas en el encabezado o en el disco. */
const ANCHO_MINIMO_ENCABEZADO = 1400;
const LADO_MINIMO_PORTADA = 1000;

await mkdir(destino, { recursive: true });

let entradas;
try {
  entradas = (await readdir(origen)).filter((n) => EXTENSIONES.test(n));
} catch {
  console.error(
    'No existe diseno/fotos-ejemplo/. Crea la carpeta y pon ahí las fotos.',
  );
  process.exit(1);
}
if (entradas.length === 0) {
  console.error(
    'No hay fotos en diseno/fotos-ejemplo/ (jpg, png, webp o avif).',
  );
  process.exit(1);
}

const hex = (r, g, b) =>
  `#${[r, g, b]
    .map((v) => Math.round(v).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;

/** Luminancia relativa (WCAG) de un color en 0–255. */
function luminancia([r, g, b]) {
  const lineal = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);
}

/** Contraste del texto blanco cálido (#FAF8F5) sobre un color. */
const contrasteConTexto = (color) =>
  (luminancia([250, 248, 245]) + 0.05) / (luminancia(color) + 0.05);

/**
 * Oscurece un color hasta que el texto blanco tenga al menos 4,5:1 encima, aun sin
 * el velo (con el velo del 55% queda todavía más oscuro).
 */
function oscurecer(color) {
  let actual = color;
  while (contrasteConTexto(actual) < 4.5) actual = actual.map((v) => v * 0.95);
  return actual;
}

/** Tono (0–360) y saturación (0–1) de un color, en el modelo HSV. */
function tonoYSaturacion([r, g, b]) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return { tono: 0, saturacion: 0 };
  let tono;
  if (max === r) tono = ((g - b) / d) % 6;
  else if (max === g) tono = (b - r) / d + 2;
  else tono = (r - g) / d + 4;
  return { tono: (tono * 60 + 360) % 360, saturacion: d / max };
}

/**
 * Dos colores para el degradado: el más vivo de la portada y el más vivo con un tono
 * distinto (al menos 60° de diferencia). Promediar zonas enteras da colores apagados.
 */
async function coloresDeLaPortada(ruta) {
  const { data } = await sharp(ruta)
    .rotate()
    .resize(24, 24, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixeles = [];
  for (let i = 0; i < data.length; i += 3) {
    const color = [data[i], data[i + 1], data[i + 2]];
    const brillo = Math.max(...color) / 255;
    const { tono, saturacion } = tonoYSaturacion(color);
    // Ni casi negros ni casi blancos: no dan color al degradado.
    if (brillo < 0.15 || (saturacion < 0.15 && brillo > 0.85)) continue;
    pixeles.push({ color, tono, puntaje: saturacion * Math.sqrt(brillo) });
  }
  pixeles.sort((a, b) => b.puntaje - a.puntaje);
  const primero = pixeles[0];
  if (!primero) return null;
  const distancia = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const segundo =
    pixeles.find((p) => distancia(p.tono, primero.tono) >= 60) ?? primero;
  return [oscurecer(segundo.color), oscurecer(primero.color)].map((c) =>
    hex(...c),
  );
}

for (const nombre of entradas) {
  const coincide = NOMBRE.exec(nombre);
  if (!coincide) {
    console.warn(
      `Se omite ${nombre}: el nombre debe ser encabezado.* o portada-<lanzamiento>.*`,
    );
    continue;
  }
  const ruta = new URL(nombre, origen);
  if ((await stat(ruta)).size > TAMANO_MAXIMO) {
    console.warn(`Se omite ${nombre}: pesa más de 30 MB.`);
    continue;
  }
  // sharp lee el contenido real: si no es una imagen válida, falla aquí.
  const imagen = sharp(archivo(ruta), { failOn: 'error' }).rotate();
  const base = coincide[1].toLowerCase();
  const { width = 0, height = 0, orientation } = await imagen.metadata();
  // Las orientaciones 5 a 8 están giradas 90°: el ancho real es el alto guardado.
  const [ancho, alto] = orientation >= 5 ? [height, width] : [width, height];
  if (base === 'encabezado' && ancho < ANCHO_MINIMO_ENCABEZADO) {
    console.warn(
      `Se omite ${nombre}: mide ${ancho} px de ancho y el mínimo es ${ANCHO_MINIMO_ENCABEZADO}.`,
    );
    continue;
  }
  if (base !== 'encabezado' && Math.min(ancho, alto) < LADO_MINIMO_PORTADA) {
    console.warn(
      `Se omite ${nombre}: mide ${ancho}×${alto} px y el mínimo es ${LADO_MINIMO_PORTADA}×${LADO_MINIMO_PORTADA}.`,
    );
    continue;
  }
  const salida = new URL(`${base}.webp`, destino);

  const preparada =
    base === 'encabezado'
      ? imagen.resize({ width: 2400, withoutEnlargement: true })
      : imagen.resize(1000, 1000, { fit: 'cover', position: 'attention' });
  // Sin .withMetadata(): sharp no copia EXIF, GPS ni perfiles de cámara.
  const info = await preparada
    .webp({ quality: 82, effort: 6 })
    .toFile(archivo(salida));
  console.log(
    `${base}.webp: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`,
  );

  if (base.startsWith('portada-')) {
    // El tono más vivo (casi siempre el más cálido) va como secundario, a la derecha.
    const colores = await coloresDeLaPortada(archivo(ruta));
    if (colores)
      console.log(
        `  Colores sugeridos para el degradado: primario ${colores[0]}, secundario ${colores[1]}`,
      );
  }
}

// Recortes para los demás artistas de ejemplo: partes distintas de las mismas dos fotos,
// hasta que haya más. [archivo, foto, izquierda, arriba, ancho, alto]
const RECORTES = [
  ['encabezado-camilo', 'portada-entre-rios.jpg', 0, 330, 1024, 600],
  ['encabezado-nube', 'portada-entre-rios.jpg', 0, 20, 1024, 520],
  ['encabezado-malecon', 'encabezado.jpg', 0, 0, 1000, 640],
  ['encabezado-dj', 'encabezado.jpg', 430, 0, 1063, 460],
  ['encabezado-loma', 'encabezado.jpg', 700, 130, 793, 510],
  ['portada-volver-al-puente', 'portada-entre-rios.jpg', 330, 540, 484, 484],
  ['portada-maleta', 'portada-entre-rios.jpg', 0, 180, 560, 560],
  ['portada-frio-de-mayo', 'portada-entre-rios.jpg', 540, 0, 484, 484],
  ['portada-malecon', 'encabezado.jpg', 0, 0, 480, 480],
  ['portada-amanecer', 'encabezado.jpg', 560, 0, 440, 440],
  ['portada-treinta-y-ocho', 'encabezado.jpg', 960, 200, 420, 420],
];
for (const [nombre, foto, left, top, width, height] of RECORTES) {
  if (!entradas.includes(foto)) continue;
  const info = await sharp(archivo(new URL(foto, origen)), { failOn: 'error' })
    .extract({ left, top, width, height })
    .webp({ quality: 80, effort: 6 })
    .toFile(archivo(new URL(`${nombre}.webp`, destino)));
  console.log(`${nombre}.webp: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
}
