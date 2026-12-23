import type { TemaReproductor } from '@escena/tipos';
import { TEMA_CASETE } from './casete/manifiesto';
import { TEMA_TOCADISCOS } from './tocadiscos/manifiesto';

/** Las imágenes por capas de cada tema, sacadas de su manifiesto. */
export function capasDelTema(tema: TemaReproductor): string[] {
  if (tema === 'tocadiscos') return Object.values(TEMA_TOCADISCOS.capas);
  return Object.values(TEMA_CASETE.capas).map((capa) => capa.url);
}

const precargas = new Map<string, Promise<void>>();
// Se guardan las imágenes para que el navegador no suelte las ya decodificadas.
const guardadas: HTMLImageElement[] = [];

/**
 * Descarga y decodifica una imagen una sola vez. No falla: si la imagen no llega,
 * el aparato se muestra igual (como mucho, con una capa que aparece después).
 */
export function precargarImagen(url: string): Promise<void> {
  const previa = precargas.get(url);
  if (previa) return previa;
  const imagen = new Image();
  imagen.decoding = 'async';
  imagen.src = url;
  guardadas.push(imagen);
  const promesa = imagen.decode().catch(() => undefined);
  precargas.set(url, promesa);
  return promesa;
}

/**
 * Precarga las capas de un tema. Se llama apenas aparece el mini reproductor, para
 * que el aparato esté listo cuando la portada termine de viajar al reproductor grande.
 */
export function precargarTema(tema: TemaReproductor): Promise<void> {
  return Promise.all(capasDelTema(tema).map(precargarImagen)).then(
    () => undefined,
  );
}
