import { readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import {
  CALIDADES_HLS,
  DURACION_MAXIMA,
  type AvisoAudio,
  type CalidadHls,
  type Hls,
  type OpcionesMedio,
  type PropositoMedio,
  type ResultadoAudio,
  type Salida,
} from '@escena/tipos';
import {
  detectarBpm,
  detectarTonalidad,
  FRECUENCIA,
  Medidor,
} from './analisis.ts';
import { ArchivoInvalido } from './errores.ts';
import {
  COMUNES,
  correr,
  entrada,
  FalloPrograma,
  type Programas,
} from './ffmpeg.ts';
import {
  formatoDeAudio,
  primerosBytes,
  type FormatoAudio,
} from './formatos.ts';
import { procesarImagen } from './imagen.ts';

export type PropositoAudio = Exclude<PropositoMedio, 'imagen'>;
type Pedido = {
  proposito: PropositoAudio;
  opciones: OpcionesMedio;
  original: string;
  /** La marca de voz del productor, ya procesada. */
  marcaVoz: string | null;
  /** Carpeta temporal donde quedan las salidas, con sus nombres finales. */
  carpeta: string;
  programas: Programas;
  senal?: AbortSignal;
};

/** Silencio que vale la pena avisar (y recortar). */
const SILENCIO_MINIMO = 2;
/** Al recortar se deja un respiro. */
const RESPIRO = 0.2;
const CADA_MARCA = 20;

const sondaSchema = z.object({
  streams: z
    .array(
      z.object({
        index: z.number(),
        codec_type: z.string().optional(),
        codec_name: z.string().optional(),
        sample_rate: z.coerce.number().optional(),
        bit_rate: z.coerce.number().optional(),
        bits_per_raw_sample: z.coerce.number().optional(),
        bits_per_sample: z.coerce.number().optional(),
        disposition: z
          .object({ attached_pic: z.number() })
          .partial()
          .optional(),
        tags: z.record(z.string(), z.string()).optional(),
      }),
    )
    .default([]),
  format: z
    .object({
      bit_rate: z.coerce.number().optional(),
      tags: z.record(z.string(), z.string()).optional(),
    })
    .default({}),
});

async function sondear(p: Pedido, formato: FormatoAudio) {
  const { salida } = await correr(
    p.programas.ffprobe,
    [
      '-v',
      'error',
      '-max_alloc',
      String(256 * 1024 * 1024),
      ...entrada(formato, p.original),
      '-show_streams',
      '-show_format',
      '-of',
      'json',
    ],
    { senal: p.senal },
  );
  const { streams, format } = sondaSchema.parse(JSON.parse(salida.toString()));
  const audio = streams.find((s) => s.codec_type === 'audio');
  if (!audio) throw new ArchivoInvalido('formato');
  const portada = streams.find(
    (s) =>
      s.disposition?.attached_pic === 1 &&
      ['mjpeg', 'png'].includes(s.codec_name ?? ''),
  );
  const codec = audio.codec_name ?? '';
  const etiquetas = { ...audio.tags, ...format.tags };
  const titulo = Object.entries(etiquetas).find(
    ([k]) => k.toLowerCase() === 'title',
  )?.[1];
  return {
    pista: audio.index,
    portada: portada?.index ?? null,
    sinPerdida:
      codec.startsWith('pcm_') || codec === 'flac' || codec === 'alac',
    bits: audio.bits_per_raw_sample || audio.bits_per_sample || 16,
    frecuencia: audio.sample_rate ?? 44100,
    kbps: Math.round((audio.bit_rate ?? format.bit_rate ?? 0) / 1000),
    // Sin caracteres de control ni espacios de más: es texto de quien sabe quién.
    titulo:
      titulo
        ?.replace(/[\p{Cc}\p{Cf}]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120) || null,
  };
}
type Sonda = Awaited<ReturnType<typeof sondear>>;

type Medidas = {
  medidor: Medidor;
  silencioInicio: number;
  silencioFinal: number;
  /** Volumen integrado (LUFS) y pico verdadero (dB). */
  volumen: number | null;
  pico: number | null;
};

/** Primera pasada: se decodifica todo, se mide y se comprueba la duración real. */
async function medir(
  p: Pedido,
  formato: FormatoAudio,
  sonda: Sonda,
  recorte: string | null,
): Promise<Medidas> {
  const medidor = new Medidor();
  const maximo = DURACION_MAXIMA[p.proposito];
  const { registro } = await correr(
    p.programas.ffmpeg,
    [
      ...COMUNES,
      ...entrada(formato, p.original),
      '-map',
      `0:${sonda.pista}`,
      // Un poco más del máximo: si llega hasta ahí, es demasiado larga.
      '-t',
      String(maximo + 5),
      '-af',
      [
        ...(recorte ? [recorte] : []),
        'silencedetect=noise=-55dB:d=0.5',
        'ebur128=peak=true:framelog=quiet',
        'aformat=channel_layouts=stereo',
        `aresample=${FRECUENCIA}`,
      ].join(','),
      '-f',
      's16le',
      '-c:a',
      'pcm_s16le',
      'pipe:1',
    ],
    { senal: p.senal, alLlegar: (t) => medidor.agregar(t) },
  );
  const { segundos } = medidor;
  if (segundos > maximo + 1) throw new ArchivoInvalido('largo');
  if (segundos < 0.5) throw new ArchivoInvalido('vacio');

  const numeros = (patron: RegExp) =>
    [...registro.matchAll(patron)].map((m) => Number(m[1]));
  const inicios = numeros(/silence_start: (-?[\d.]+)/g);
  const finales = numeros(/silence_end: (-?[\d.]+)/g);
  const primero = inicios[0];
  const silencioInicio =
    primero !== undefined && primero < 0.05 ? (finales[0] ?? segundos) : 0;
  if (silencioInicio >= segundos - 0.3) throw new ArchivoInvalido('vacio');
  const ultimo = inicios.at(-1);
  const silencioFinal =
    ultimo !== undefined &&
    ultimo > silencioInicio &&
    // ffmpeg cierra el último silencio justo al terminar.
    (finales.length < inicios.length || finales.at(-1)! > segundos - 0.1)
      ? segundos - ultimo
      : 0;
  return {
    medidor,
    silencioInicio,
    silencioFinal,
    volumen: numeros(/\bI:\s+(-?[\d.]+) LUFS/g).at(-1) ?? null,
    pico: numeros(/Peak:\s+(-?[\d.]+) dBFS/g).at(-1) ?? null,
  };
}

/** Solo avisan: nunca impiden publicar. */
function avisosDe(m: Medidas, sonda: Sonda): AvisoAudio[] {
  const avisos: AvisoAudio[] = [];
  const s = (v: number) => Math.round(v * 10) / 10;
  if (m.silencioInicio >= SILENCIO_MINIMO)
    avisos.push({ tipo: 'silencio-inicio', segundos: s(m.silencioInicio) });
  if (m.silencioFinal >= SILENCIO_MINIMO)
    avisos.push({ tipo: 'silencio-final', segundos: s(m.silencioFinal) });
  if (m.pico !== null && m.pico > 1) avisos.push({ tipo: 'saturado' });
  if (m.volumen !== null && m.volumen < -26)
    avisos.push({ tipo: 'volumen-bajo' });
  if (!sonda.sinPerdida && sonda.kbps > 0 && sonda.kbps < 160)
    avisos.push({ tipo: 'calidad-baja' });
  return avisos;
}

/** Lista de una calidad que escribió ffmpeg → dónde está cada segmento. */
export function leerLista(lista: string): Omit<CalidadHls, 'ancho'> {
  const cabecera = Number(/EXT-X-MAP:.*BYTERANGE="(\d+)@0"/.exec(lista)?.[1]);
  const segmentos = [
    ...lista.matchAll(/#EXTINF:([\d.]+),[^#]*#EXT-X-BYTERANGE:(\d+)@(\d+)/g),
  ].map(
    (m) =>
      [Number(m[1]), Number(m[2]), Number(m[3])] as [number, number, number],
  );
  if (!cabecera || !segmentos.length)
    throw new Error('La lista de segmentos no tiene la forma esperada.');
  return { cabecera, segmentos };
}

export async function procesarAudio(p: Pedido): Promise<ResultadoAudio> {
  const formato = formatoDeAudio(await primerosBytes(p.original));
  if (!formato) throw new ArchivoInvalido('formato');
  let sonda: Sonda;
  let medidas: Medidas;
  let recorte: string | null = null;
  let avisos: AvisoAudio[];
  try {
    sonda = await sondear(p, formato);
    medidas = await medir(p, formato, sonda, null);
    avisos = avisosDe(medidas, sonda);
    if (p.opciones.recortarSilencio) {
      const { silencioInicio: a, silencioFinal: z } = medidas;
      const desde = a >= SILENCIO_MINIMO ? a - RESPIRO : 0;
      const hasta =
        medidas.medidor.segundos - (z >= SILENCIO_MINIMO ? z - RESPIRO : 0);
      if (desde > 0 || hasta < medidas.medidor.segundos) {
        recorte = `atrim=start=${desde.toFixed(3)}:end=${hasta.toFixed(3)},asetpts=PTS-STARTPTS`;
        medidas = await medir(p, formato, sonda, recorte);
        avisos = avisosDe(medidas, sonda);
      }
    }
  } catch (e) {
    // Un archivo roto o disfrazado: ffmpeg no lo pudo leer.
    if (e instanceof FalloPrograma || e instanceof z.ZodError)
      throw new ArchivoInvalido('formato');
    throw e;
  }

  const archivos: Salida[] = ['alta.m4a'];
  const esCancion = p.proposito === 'cancion' || p.proposito === 'set';
  const conFlac = esCancion && sonda.sinPerdida;
  const hls = await codificar(p, formato, sonda, recorte, esCancion, conFlac);
  if (hls) archivos.push('hls-96.mp4', 'hls-160.mp4', 'hls-256.mp4');
  if (conFlac) archivos.push('sin-perdida.flac');
  const { medidor } = medidas;
  if (esCancion) {
    await writeFile(
      join(p.carpeta, 'envolvente.json'),
      JSON.stringify(medidor.envolvente()),
    );
    archivos.push('envolvente.json');
  }

  let colores: ResultadoAudio['colores'] = null;
  if (p.proposito === 'cancion' && sonda.portada !== null) {
    const portada = await portadaDe(p, formato, sonda.portada);
    if (portada) {
      await writeFile(join(p.carpeta, 'portada.webp'), portada.webp);
      archivos.push('portada.webp');
      colores = portada.colores;
    }
  }

  const conMusica = p.proposito === 'cancion' || p.proposito === 'beat';
  const musica = medidor.musica();
  return {
    clase: 'audio',
    duracionSegundos: Math.max(1, Math.round(medidor.segundos)),
    archivos,
    hls,
    bpm: conMusica ? detectarBpm(musica) : null,
    tonalidad: conMusica ? detectarTonalidad(musica) : null,
    avisos,
    picos: medidor.picos(),
    titulo: sonda.titulo,
    colores,
  };
}

async function codificar(
  p: Pedido,
  formato: FormatoAudio,
  sonda: Sonda,
  recorte: string | null,
  conHls: boolean,
  conFlac: boolean,
): Promise<Hls | null> {
  const en = (nombre: string) => join(p.carpeta, nombre);
  const aac = sonda.frecuencia === 44100 ? 44100 : 48000;
  const base = `[0:${sonda.pista}]${recorte ? `${recorte},` : ''}`;
  const estereo = `aformat=channel_layouts=stereo,aresample=${aac}`;
  const limpio = ['-map_metadata', '-1', '-map_chapters', '-1', '-vn'];
  const correrFfmpeg = (argumentos: string[]) =>
    correr(
      p.programas.ffmpeg,
      [...COMUNES, '-v', 'error', '-y', ...argumentos],
      {
        senal: p.senal,
      },
    );

  if (!conHls) {
    const marca = p.proposito === 'beat' && p.marcaVoz;
    // La marca de voz suena a los 3 segundos y se repite cada 20.
    const filtro = marca
      ? `${base}${estereo}[musica];[1:a]${estereo},adelay=3000:all=1,apad=whole_dur=${CADA_MARCA},atrim=end=${CADA_MARCA},aloop=loop=-1:size=${CADA_MARCA * aac}[voz];[musica][voz]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]`
      : `${base}${estereo}[a]`;
    await correrFfmpeg([
      ...entrada(formato, p.original),
      ...(marca ? entrada('mov', p.marcaVoz!) : []),
      '-filter_complex',
      filtro,
      '-map',
      '[a]',
      ...limpio,
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      en('alta.m4a'),
    ]);
    return null;
  }

  const salidasHls = CALIDADES_HLS.flatMap((c) => [
    '-map',
    `[a${c}]`,
    ...limpio,
    '-c:a',
    'aac',
    '-b:a',
    `${c}k`,
    '-f',
    'hls',
    '-hls_time',
    '6',
    '-hls_playlist_type',
    'vod',
    '-hls_segment_type',
    'fmp4',
    '-hls_flags',
    'single_file',
    '-hls_segment_filename',
    en(`hls-${c}.mp4`),
    en(`${c}.m3u8`),
  ]);
  const ramas = CALIDADES_HLS.map((c) => `[a${c}]`).join('');
  const flac = conFlac
    ? [
        '-map',
        '[sp]',
        ...limpio,
        '-c:a',
        'flac',
        ...(sonda.bits > 16
          ? ['-sample_fmt', 's32', '-bits_per_raw_sample', '24']
          : ['-sample_fmt', 's16']),
        en('sin-perdida.flac'),
      ]
    : [];
  const partes = conFlac
    ? `${base}asplit=2[x][y];[x]${estereo},asplit=3${ramas};[y]aresample=${Math.min(sonda.frecuencia, 48000)}[sp]`
    : `${base}${estereo},asplit=3${ramas}`;
  await correrFfmpeg([
    ...entrada(formato, p.original),
    '-filter_complex',
    partes,
    ...salidasHls,
    ...flac,
  ]);
  // La de un solo archivo es la misma de 256, sin volver a comprimir.
  await correrFfmpeg([
    '-f',
    'mov',
    '-i',
    en('hls-256.mp4'),
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    en('alta.m4a'),
  ]);
  const calidades = await Promise.all(
    CALIDADES_HLS.map(async (c): Promise<[string, CalidadHls]> => {
      const lista = leerLista(await readFile(en(`${c}.m3u8`), 'utf8'));
      const { size } = await stat(en(`hls-${c}.mp4`));
      const segundos = lista.segmentos.reduce((s, [d]) => s + d, 0);
      const ultimo = lista.segmentos.at(-1)!;
      if (ultimo[1] + ultimo[2] > size)
        throw new Error('Los segmentos no caben en el archivo.');
      return [
        c,
        { ...lista, ancho: Math.ceil(((size * 8) / segundos) * 1.05) },
      ];
    }),
  );
  return Object.fromEntries(calidades) as Hls;
}

/** La portada que traía el archivo. Si está rota, simplemente no hay. */
async function portadaDe(p: Pedido, formato: FormatoAudio, pista: number) {
  try {
    const { salida } = await correr(
      p.programas.ffmpeg,
      [
        ...COMUNES,
        '-v',
        'error',
        ...entrada(formato, p.original),
        '-map',
        `0:${pista}`,
        '-c',
        'copy',
        '-frames:v',
        '1',
        '-f',
        'image2pipe',
        'pipe:1',
      ],
      { senal: p.senal },
    );
    return await procesarImagen(salida);
  } catch (e) {
    if (e instanceof FalloPrograma || e instanceof ArchivoInvalido) return null;
    throw e;
  }
}
