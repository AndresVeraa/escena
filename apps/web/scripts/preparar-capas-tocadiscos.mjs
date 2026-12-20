// Convierte las capas del tocadiscos (diseno/capas/tocadiscos/*.png) en las que usa la web
// (public/temas/tocadiscos/*.webp). Uso: pnpm --filter @escena/web capas:tocadiscos
//
// - base y brazo: lienzo completo (sus coordenadas son las del manifiesto).
// - plato: recorte cuadrado alrededor del eje, para girarlo sobre su centro.
// - disco: viene centrado en su propio lienzo; se recorta a su borde exacto.
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const origen = new URL('../../../diseno/capas/tocadiscos/', import.meta.url);
const destino = new URL('../public/temas/tocadiscos/', import.meta.url);
const tema = JSON.parse(
  await readFile(
    new URL(
      '../src/componentes/reproductor/temas/tocadiscos/tema.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
await mkdir(destino, { recursive: true });

const calidad = { quality: 84, alphaQuality: 90, effort: 6 };
const guardar = async (imagen, nombre) => {
  const info = await imagen
    .webp(calidad)
    .toFile(new URL(nombre, destino).pathname.replace(/^\/([A-Z]:)/, '$1'));
  console.log(
    `${nombre}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`,
  );
};
const ruta = (nombre) =>
  new URL(nombre, origen).pathname.replace(/^\/([A-Z]:)/, '$1');

/** Caja de los píxeles visibles (alfa > 8). */
async function cajaVisible(archivo) {
  const { data, info } = await sharp(archivo)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let minX = info.width,
    minY = info.height,
    maxX = 0,
    maxY = 0;
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (data[(y * info.width + x) * info.channels + 3] > 8) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
  return {
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

await guardar(sharp(ruta('base.png')), 'base.webp');
await guardar(sharp(ruta('brazo.png')), 'brazo.webp');

const r = Math.round(tema.plato.radio);
await guardar(
  sharp(ruta('plato.png'))
    .extract({
      left: Math.round(tema.centro.x - r),
      top: Math.round(tema.centro.y - r),
      width: 2 * r,
      height: 2 * r,
    })
    .resize(640),
  'plato.webp',
);

const caja = await cajaVisible(ruta('disco.png'));
const lado = Math.max(caja.width, caja.height);
if (Math.abs(caja.width - caja.height) > 2)
  throw new Error(`El disco no es circular: ${caja.width}×${caja.height}`);
await guardar(
  sharp(ruta('disco.png'))
    .extract({ ...caja, width: lado, height: lado })
    .resize(640),
  'disco.webp',
);
