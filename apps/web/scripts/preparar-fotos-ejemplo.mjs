// Convierte las fotos del artista de ejemplo (diseno/fotos-ejemplo/) en las que usa la web
// (public/demo/*.webp). Uso: pnpm --filter @escena/web fotos:ejemplo
//
// Nombres que espera (jpg, jpeg, png, webp o avif):
//   encabezado.*            Foto del encabezado del perfil (horizontal, 2000 px de ancho o más).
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
  console.error('No hay fotos en diseno/fotos-ejemplo/ (jpg, png, webp o avif).');
  process.exit(1);
}

const hex = (r, g, b) =>
  `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;

/** Oscurece un color hasta que el texto blanco encima tenga buen contraste. */
function oscurecer([r, g, b], factor = 0.55) {
  return [r * factor, g * factor, b * factor];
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
    // Dos colores para el degradado: la mitad de arriba a la izquierda y la de abajo
    // a la derecha, oscurecidos para que el texto blanco siga leyéndose.
    const { data } = await sharp(archivo(ruta))
      .rotate()
      .resize(2, 2, { fit: 'fill' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const primario = hex(...oscurecer([data[0], data[1], data[2]]));
    const secundario = hex(...oscurecer([data[9], data[10], data[11]]));
    console.log(
      `  Colores sugeridos para el degradado: primario ${primario}, secundario ${secundario}`,
    );
  }
}
