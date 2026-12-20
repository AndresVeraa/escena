// Convierte las capas del casete (diseno/capas/casete/*.png) en las que usa la web
// (public/temas/casete/*.webp). Uso: pnpm --filter @escena/web capas:casete
//
// Todas las capas vienen alineadas en el lienzo de 1024 de cuerpo.png: cada una se
// recorta en la caja que indica el manifiesto (temas/casete/tema.json), así la web
// la pone en el mismo lugar. El eje del carrete viene centrado en su propio lienzo
// porque gira: solo se reduce.
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const origen = new URL('../../../diseno/capas/casete/', import.meta.url);
const destino = new URL('../public/temas/casete/', import.meta.url);
const tema = JSON.parse(
  await readFile(
    new URL('../src/componentes/reproductor/temas/casete/tema.json', import.meta.url),
    'utf8',
  ),
);
await mkdir(destino, { recursive: true });

const archivo = (url) => url.pathname.replace(/^\/([A-Z]:)/, '$1');
const calidad = { quality: 86, alphaQuality: 92, effort: 6 };

async function guardar(imagen, nombre) {
  const info = await imagen.webp(calidad).toFile(archivo(new URL(nombre, destino)));
  console.log(`${nombre}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
}

/** Recorta una capa en su caja del lienzo (la caja no puede salirse del lienzo). */
async function recortar(png, caja, nombre) {
  const { x, y, ancho, alto } = caja;
  if (x < 0 || y < 0 || x + ancho > tema.lienzo || y + alto > tema.lienzo)
    throw new Error(`La caja de ${nombre} se sale del lienzo`);
  await guardar(
    sharp(archivo(new URL(png, origen))).extract({ left: x, top: y, width: ancho, height: alto }),
    nombre,
  );
}

const { capas } = tema;
await recortar('cuerpo.png', capas.cuerpo, 'cuerpo.webp');
await recortar('casete.png', capas.casete, 'casete.webp');
await recortar('tecla.png', capas.tecla, 'tecla.webp');
await recortar('cara-medidor.png', capas.caraMedidor, 'cara-medidor.webp');
await recortar('aguja-medidor.png', capas.agujaMedidor, 'aguja-medidor.webp');
// En pantalla el eje mide ~46 px del lienzo; 160 px alcanzan para pantallas de alta densidad.
await guardar(sharp(archivo(new URL('eje-carrete.png', origen))).resize(160), 'eje-carrete.webp');
