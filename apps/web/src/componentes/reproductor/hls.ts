import type Hls from 'hls.js/light';

/**
 * Audio en varias calidades (HLS). Empieza siempre en la más alta y solo baja si la
 * conexión no alcanza; cuando mejora, vuelve a subir. En iPhone y Safari lo hace el propio
 * navegador; en los demás, hls.js, que se descarga la primera vez que hace falta.
 */
export type ModoHls = 'navegador' | 'hls.js' | 'no';

export function modoHls(
  el: Pick<HTMLMediaElement, 'canPlayType'>,
  ventana: object = window,
): ModoHls {
  const nativo = el.canPlayType('application/vnd.apple.mpegurl') !== '';
  // Chrome también dice que puede, pero ahí hls.js elige mejor la calidad.
  if (
    nativo &&
    ('ManagedMediaSource' in ventana || !('MediaSource' in ventana))
  )
    return 'navegador';
  return 'MediaSource' in ventana ? 'hls.js' : 'no';
}

/** Conexión supuesta al empezar (bits por segundo): alcanza de sobra para 256 kbps. */
const CONEXION_INICIAL = 2_000_000;

/** Conecta la lista HLS al elemento de audio. `alFallar` se llama una sola vez. */
export async function conectarHls(
  el: HTMLMediaElement,
  url: string,
  segundos: number,
  { alListo, alFallar }: { alListo: () => void; alFallar: () => void },
  vigente: () => boolean,
): Promise<Hls | null> {
  let Clase: typeof Hls;
  try {
    Clase = (await import('hls.js/light')).default;
  } catch {
    if (vigente()) alFallar();
    return null;
  }
  if (!vigente()) return null;
  if (!Clase.isSupported()) {
    alFallar();
    return null;
  }
  const hls = new Clase({
    // Sin worker: la CSP no tiene que permitir código desde blob:.
    enableWorker: false,
    startPosition: segundos > 0 ? segundos : -1,
    abrEwmaDefaultEstimate: CONEXION_INICIAL,
    maxBufferLength: 40,
  });
  hls.on(Clase.Events.MANIFEST_PARSED, () => {
    hls.startLevel = hls.levels.length - 1;
    alListo();
  });
  hls.on(Clase.Events.ERROR, (_, error) => {
    if (error.fatal) alFallar();
  });
  hls.loadSource(url);
  hls.attachMedia(el);
  return hls;
}
