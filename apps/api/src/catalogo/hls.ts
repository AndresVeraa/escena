import { CALIDADES_HLS, type CalidadHls, type Hls } from '@escena/tipos';

export type CalidadDeLista = 'maestra' | (typeof CALIDADES_HLS)[number];
export const esCalidadDeLista = (v: string): v is CalidadDeLista =>
  v === 'maestra' || (CALIDADES_HLS as readonly string[]).includes(v);

/** La que elige entre calidades. Empieza por la mejor: es la que suena por defecto. */
export function listaMaestra(hls: Hls): string {
  return [
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    '#EXT-X-INDEPENDENT-SEGMENTS',
    ...[...CALIDADES_HLS]
      .reverse()
      .flatMap((c) => [
        `#EXT-X-STREAM-INF:BANDWIDTH=${hls[c].ancho},CODECS="mp4a.40.2"`,
        c,
      ]),
    '',
  ].join('\n');
}

/**
 * Todos los segmentos de una calidad viven en un solo archivo: basta firmar una
 * dirección y el reproductor pide pedazos (Range). El audio no pasa por la API.
 */
export function listaDeCalidad(c: CalidadHls, url: string): string {
  const maxima = Math.ceil(Math.max(...c.segmentos.map(([d]) => d)));
  return [
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    `#EXT-X-TARGETDURATION:${maxima}`,
    '#EXT-X-MEDIA-SEQUENCE:0',
    '#EXT-X-PLAYLIST-TYPE:VOD',
    `#EXT-X-MAP:URI="${url}",BYTERANGE="${c.cabecera}@0"`,
    ...c.segmentos.flatMap(([duracion, tamano, inicio]) => [
      `#EXTINF:${duracion.toFixed(5)},`,
      `#EXT-X-BYTERANGE:${tamano}@${inicio}`,
      url,
    ]),
    '#EXT-X-ENDLIST',
    '',
  ].join('\n');
}
