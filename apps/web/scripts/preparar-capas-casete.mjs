// Convierte las capas del casete (diseno/capas/casete/*.png) en las que usa la web
// (public/temas/casete/*.webp). Uso: pnpm --filter @escena/web capas:casete
//
// Todas las capas vienen alineadas en el lienzo de 1024 de cuerpo.png: cada una se
// recorta en la caja que indica el manifiesto (temas/casete/tema.json), así la web
// la pone en el mismo lugar. El eje del carrete viene centrado en su propio lienzo
// porque gira: solo se reduce.
//
// La puerta se recorta de cuerpo.png como capa aparte (gira sobre su bisagra), y en
// el cuerpo su lugar queda como un hueco oscuro, que se ve cuando la puerta se abre.
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const origen = new URL('../../../diseno/capas/casete/', import.meta.url);
const destino = new URL('../public/temas/casete/', import.meta.url);
const tema = JSON.parse(
  await readFile(
    new URL(
      '../src/componentes/reproductor/temas/casete/tema.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
await mkdir(destino, { recursive: true });

const archivo = (url) => url.pathname.replace(/^\/([A-Z]:)/, '$1');
const calidad = { quality: 86, alphaQuality: 92, effort: 6 };

async function guardar(imagen, nombre) {
  const info = await imagen
    .webp(calidad)
    .toFile(archivo(new URL(nombre, destino)));
  console.log(
    `${nombre}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`,
  );
}

/** Recorta una capa (un PNG o una imagen ya preparada) en su caja del lienzo. */
async function recortar(png, caja, nombre) {
  const { x, y, ancho, alto } = caja;
  if (x < 0 || y < 0 || x + ancho > tema.lienzo || y + alto > tema.lienzo)
    throw new Error(`La caja de ${nombre} se sale del lienzo`);
  const imagen = Buffer.isBuffer(png)
    ? sharp(png)
    : sharp(archivo(new URL(png, origen)));
  await guardar(
    imagen.extract({ left: x, top: y, width: ancho, height: alto }),
    nombre,
  );
}

/** El cuerpo con el lugar de la puerta pintado como un hueco oscuro, con sombra en los bordes. */
async function cuerpoConHueco() {
  const { x, y, ancho, alto } = tema.puerta;
  const hueco =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tema.lienzo}" height="${tema.lienzo}">
  <defs>
    <linearGradient id="fondo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#050506"/><stop offset="1" stop-color="#121215"/>
    </linearGradient>
    <radialGradient id="sombra" cx="0.5" cy="0.45" r="0.75">
      <stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.7"/>
    </radialGradient>
  </defs>
  <rect x="${x}" y="${y}" width="${ancho}" height="${alto}" fill="url(#fondo)"/>
  <rect x="${x}" y="${y}" width="${ancho}" height="${alto}" fill="url(#sombra)"/>
</svg>`);
  return sharp(archivo(new URL('cuerpo.png', origen)))
    .composite([{ input: hueco }])
    .png()
    .toBuffer();
}

const { capas } = tema;
await recortar(await cuerpoConHueco(), capas.cuerpo, 'cuerpo.webp');
await recortar('cuerpo.png', tema.puerta, 'puerta.webp');
await recortar('casete.png', capas.casete, 'casete.webp');
await recortar('tecla.png', capas.tecla, 'tecla.webp');
await recortar('cara-medidor.png', capas.caraMedidor, 'cara-medidor.webp');
await recortar('aguja-medidor.png', capas.agujaMedidor, 'aguja-medidor.webp');
// En pantalla el eje mide ~46 px del lienzo; 160 px alcanzan para pantallas de alta densidad.
await guardar(
  sharp(archivo(new URL('eje-carrete.png', origen))).resize(160),
  'eje-carrete.webp',
);
