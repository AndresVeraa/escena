import {
  estadoMedioSchema,
  subidaSchema,
  TAMANO_MAXIMO,
  type EstadoDeMedio,
  type PropositoMedio,
  type Subida,
} from '@escena/tipos';
import { llamarApi } from './api';

/**
 * Subida por partes. Cada parte va directo al almacén con una dirección firmada; si se
 * corta la conexión solo se repite la que iba, y si se cierra la página, al elegir otra
 * vez el mismo archivo sigue donde quedó.
 */
export class ErrorSubida extends Error {}
const MB = 1024 * 1024;
const INTENTOS = 6;

export const EXTENSIONES_AUDIO = [
  'wav',
  'flac',
  'aiff',
  'aif',
  'mp3',
  'm4a',
  'ogg',
  'webm',
];
export const EXTENSIONES_IMAGEN = ['jpg', 'jpeg', 'png', 'webp'];

/** Revisión rápida para avisar antes de subir. La de verdad la hace el worker. */
export function problemaDelArchivo(
  { name, size }: Pick<File, 'name' | 'size'>,
  proposito: PropositoMedio,
): string | null {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  const validas =
    proposito === 'imagen' ? EXTENSIONES_IMAGEN : EXTENSIONES_AUDIO;
  if (!validas.includes(extension))
    return proposito === 'imagen'
      ? 'Usa una foto JPG, PNG o WebP.'
      : 'Usa un archivo WAV, FLAC, AIFF, MP3 o M4A.';
  if (size === 0) return 'El archivo está vacío.';
  if (size > TAMANO_MAXIMO[proposito])
    return `El archivo pesa más de ${TAMANO_MAXIMO[proposito] / MB} MB.`;
  return null;
}

/** Qué bytes lleva la parte `numero` (empieza en 1). */
export function rangoParte(
  numero: number,
  tamanoParte: number,
  tamano: number,
): [desde: number, hasta: number] {
  const desde = (numero - 1) * tamanoParte;
  return [desde, Math.min(desde + tamanoParte, tamano)];
}

// --- Subidas sin terminar, para seguirlas otro día ---

const CLAVE = 'escena:subidas';
type Recuerdo = { huella: string; id: string; fecha: number };
const huellaDe = (a: File, p: PropositoMedio) =>
  `${p}|${a.name}|${a.size}|${a.lastModified}`;

function recuerdos(): Recuerdo[] {
  try {
    const lista: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
    return Array.isArray(lista) ? (lista as Recuerdo[]) : [];
  } catch {
    return [];
  }
}
function recordar(huella: string, id: string | null) {
  try {
    const otras = recuerdos().filter((r) => r.huella !== huella);
    if (id) otras.unshift({ huella, id, fecha: Date.now() });
    localStorage.setItem(CLAVE, JSON.stringify(otras.slice(0, 40)));
  } catch {
    // Sin almacenamiento, la subida funciona igual; solo no se puede seguir otro día.
  }
}

/** Pide permiso para subir, o retoma una subida que quedó a medias. */
export async function abrirSubida(
  archivo: File,
  proposito: PropositoMedio,
): Promise<Subida> {
  const huella = huellaDe(archivo, proposito);
  const previa = recuerdos().find((r) => r.huella === huella);
  if (previa) {
    const r = await pedirSubida(previa.id);
    if (r.ok && r.datos.estado === 'subiendo') return r.datos;
    recordar(huella, null);
  }
  const r = await llamarApi('POST', '/estudio/medios', {
    cuerpo: {
      proposito,
      nombre: archivo.name.slice(-200),
      tamano: archivo.size,
    },
    esquema: subidaSchema,
  });
  if (!r.ok) throw new ErrorSubida(r.mensaje);
  recordar(huella, r.datos.id);
  return r.datos;
}

const pedirSubida = (id: string) =>
  llamarApi('GET', `/estudio/medios/${encodeURIComponent(id)}/subida`, {
    esquema: subidaSchema,
  });

function enviarParte(
  url: string,
  parte: Blob,
  senal: AbortSignal,
  alAvanzar: (bytes: number) => void,
): Promise<number> {
  return new Promise((resolver, fallar) => {
    // XMLHttpRequest y no fetch: es el único que dice cuánto lleva enviado.
    const x = new XMLHttpRequest();
    const cancelar = () => x.abort();
    senal.addEventListener('abort', cancelar, { once: true });
    x.open('PUT', url);
    x.setRequestHeader('Content-Type', 'application/octet-stream');
    x.upload.onprogress = (e) => alAvanzar(e.loaded);
    x.onloadend = () => {
      senal.removeEventListener('abort', cancelar);
      if (senal.aborted) fallar(new DOMException('', 'AbortError'));
      else resolver(x.status);
    };
    x.send(parte);
  });
}

const esperar = (ms: number, senal: AbortSignal) =>
  new Promise<void>((resolver, fallar) => {
    const t = setTimeout(listo, ms);
    function listo() {
      clearTimeout(t);
      window.removeEventListener('online', listo);
      senal.removeEventListener('abort', cancelar);
      resolver();
    }
    function cancelar() {
      clearTimeout(t);
      window.removeEventListener('online', listo);
      fallar(new DOMException('', 'AbortError'));
    }
    window.addEventListener('online', listo);
    senal.addEventListener('abort', cancelar, { once: true });
  });

export async function enviarArchivo(
  archivo: File,
  proposito: PropositoMedio,
  inicial: Subida,
  senal: AbortSignal,
  alAvanzar: (bytes: number) => void,
): Promise<void> {
  let subida = inicial;
  let fallos = 0;
  while (subida.faltan.length > 0) {
    const [{ numero, url }] = subida.faltan as [Subida['faltan'][number]];
    const [desde, hasta] = rangoParte(
      numero,
      subida.tamanoParte,
      subida.tamano,
    );
    // Lo que ya está arriba: todo menos lo que falta.
    const falta = subida.faltan.reduce((n, f) => {
      const [a, b] = rangoParte(f.numero, subida.tamanoParte, subida.tamano);
      return n + b - a;
    }, 0);
    const listo = subida.tamano - falta;
    const estado = await enviarParte(
      url,
      archivo.slice(desde, hasta),
      senal,
      (n) => alAvanzar(listo + Math.min(n, hasta - desde)),
    );
    if (estado >= 200 && estado < 300) {
      fallos = 0;
      subida = { ...subida, faltan: subida.faltan.slice(1) };
      continue;
    }
    fallos += 1;
    if (fallos >= INTENTOS)
      throw new ErrorSubida(
        'Se perdió la conexión. Toca «Reintentar» para seguir donde quedó.',
      );
    await esperar(Math.min(1000 * 2 ** fallos, 20_000), senal);
    // El permiso pudo vencer: se piden direcciones nuevas de lo que falta.
    const nueva = await pedirSubida(subida.id);
    if (nueva.ok) {
      if (nueva.datos.estado !== 'subiendo') break;
      subida = nueva.datos;
    } else if (nueva.estado === 404)
      throw new ErrorSubida('Esta subida venció. Elige el archivo otra vez.');
  }
  const r = await llamarApi('POST', `/estudio/medios/${subida.id}/completar`);
  if (!r.ok) throw new ErrorSubida(r.mensaje);
  recordar(huellaDe(archivo, proposito), null);
}

/** Espera a que el worker termine de preparar un archivo suelto (foto, nota de voz). */
export async function esperarMedio(
  id: string,
  senal: AbortSignal,
): Promise<EstadoDeMedio> {
  let fallos = 0;
  for (;;) {
    const r = await llamarApi('GET', `/estudio/medios/${id}`, {
      esquema: estadoMedioSchema,
    });
    senal.throwIfAborted();
    if (r.ok) {
      fallos = 0;
      if (r.datos.estado === 'lista') return r.datos;
      if (r.datos.estado === 'error')
        throw new ErrorSubida(
          r.datos.error ?? 'No pudimos procesar el archivo.',
        );
    } else if ((fallos += 1) > 5) throw new ErrorSubida(r.mensaje);
    await esperar(1500, senal);
  }
}

/** Sube un archivo suelto y espera a que quede listo para usarse. */
export async function subirYEsperar(
  archivo: File,
  proposito: PropositoMedio,
  senal: AbortSignal,
  alAvanzar: (bytes: number) => void,
): Promise<EstadoDeMedio> {
  const problema = problemaDelArchivo(archivo, proposito);
  if (problema) throw new ErrorSubida(problema);
  const s = await abrirSubida(archivo, proposito);
  senal.throwIfAborted();
  await enviarArchivo(archivo, proposito, s, senal, alAvanzar);
  return esperarMedio(s.id, senal);
}

export const enMegas = (bytes: number) =>
  `${(bytes / MB).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB`;
