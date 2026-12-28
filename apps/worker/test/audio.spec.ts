import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  envolventeSchema,
  resultadoMedioSchema,
  type OpcionesMedio,
} from '@escena/tipos';
import { procesarAudio, type PropositoAudio } from '../src/audio.ts';
import { ArchivoInvalido } from '../src/errores.ts';
import { procesarImagen } from '../src/imagen.ts';

const programas = {
  ffmpeg: process.env.FFMPEG ?? 'ffmpeg',
  ffprobe: process.env.FFPROBE ?? 'ffprobe',
};
let base: string;
const ruta = (n: string) => join(base, n);

function ffmpeg(...argumentos: string[]) {
  const r = spawnSync(programas.ffmpeg, ['-v', 'error', '-y', ...argumentos]);
  if (r.status !== 0) throw new Error(String(r.stderr));
}
/** Un golpe por tiempo a 100 BPM sobre un acorde de La menor. */
const RITMO =
  "aevalsrc='0.5*sin(2*PI*70*t)*exp(-18*mod(t\\,0.6))+0.05*(sin(2*PI*220*t)+sin(2*PI*261.63*t)+sin(2*PI*329.63*t))':s=44100:d=24";

async function procesar(
  archivo: string,
  proposito: PropositoAudio = 'cancion',
  opciones: OpcionesMedio = {},
  marcaVoz: string | null = null,
) {
  const carpeta = await mkdtemp(join(base, 'salida-'));
  const r = await procesarAudio({
    proposito,
    opciones,
    original: ruta(archivo),
    marcaVoz,
    carpeta,
    programas,
  });
  return { r, carpeta };
}
const motivoDe = (p: Promise<unknown>) =>
  p.then(
    () => 'ninguno',
    (e: unknown) => (e instanceof ArchivoInvalido ? e.motivo : String(e)),
  );

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), 'escena-prueba-'));
  ffmpeg('-f', 'lavfi', '-i', RITMO, '-ac', '2', ruta('ritmo.wav'));
  ffmpeg('-i', ruta('ritmo.wav'), '-b:a', '96k', ruta('ritmo.mp3'));
  ffmpeg(
    '-i',
    ruta('ritmo.wav'),
    '-af',
    'adelay=3000:all=1,apad=pad_dur=4',
    ruta('con-silencio.wav'),
  );
  ffmpeg('-f', 'lavfi', '-i', 'anullsrc=d=5', ruta('mudo.wav'));
  ffmpeg('-f', 'lavfi', '-i', 'sine=880:d=1', ruta('marca.m4a'));
}, 60_000);
afterAll(() => rm(base, { recursive: true, force: true }));

describe('canciones', () => {
  it('un WAV sale en tres calidades, sin pérdida, con su onda, tempo y tonalidad', async () => {
    const { r, carpeta } = await procesar('ritmo.wav');
    resultadoMedioSchema.parse(r);
    expect(r).toMatchObject({
      duracionSegundos: 24,
      bpm: 100,
      tonalidad: 'la-menor',
    });
    expect(r.archivos).toEqual([
      'alta.m4a',
      'hls-96.mp4',
      'hls-160.mp4',
      'hls-256.mp4',
      'sin-perdida.flac',
      'envolvente.json',
    ]);
    expect(r.picos).toHaveLength(120);
    const envolvente = envolventeSchema.parse(
      JSON.parse(await readFile(join(carpeta, 'envolvente.json'), 'utf8')),
    );
    expect(envolvente.canales[0]!.length / 20).toBeCloseTo(24, 0);
    // Cada segmento empieza donde termina el anterior.
    for (const { cabecera, segmentos } of Object.values(r.hls!)) {
      expect(segmentos[0]![2]).toBe(cabecera);
      segmentos.slice(1).forEach(([, , inicio], i) => {
        expect(inicio).toBe(segmentos[i]![1] + segmentos[i]![2]);
      });
      expect(segmentos.reduce((s, [d]) => s + d, 0)).toBeCloseTo(24, 0);
    }
    // Un segmento con su cabecera se puede reproducir solo.
    const hls = await readFile(join(carpeta, 'hls-160.mp4'));
    const { cabecera, segmentos } = r.hls!['160'];
    const [, tamano, inicio] = segmentos[1]!;
    await writeFile(
      ruta('pedazo.mp4'),
      Buffer.concat([
        hls.subarray(0, cabecera),
        hls.subarray(inicio, inicio + tamano),
      ]),
    );
    ffmpeg('-i', ruta('pedazo.mp4'), '-f', 'null', '-');
  }, 60_000);

  it('un MP3 no ofrece "sin pérdida" y avisa si es de baja calidad', async () => {
    const { r } = await procesar('ritmo.mp3');
    expect(r.archivos).not.toContain('sin-perdida.flac');
    expect(r.avisos.map((a) => a.tipo)).toContain('calidad-baja');
  }, 60_000);

  it('avisa el silencio y lo recorta si se lo piden', async () => {
    const { r } = await procesar('con-silencio.wav');
    const de = (tipo: string) => r.avisos.find((a) => a.tipo === tipo);
    expect(de('silencio-inicio')!.segundos).toBeCloseTo(3, 0);
    expect(de('silencio-final')!.segundos).toBeGreaterThan(3.5);
    const { r: corto } = await procesar('con-silencio.wav', 'cancion', {
      recortarSilencio: true,
    });
    expect(corto.avisos.filter((a) => a.tipo.startsWith('silencio'))).toEqual(
      [],
    );
    expect(corto.duracionSegundos).toBeLessThan(26);
  }, 60_000);

  it('usa la portada y el título que trae el archivo', async () => {
    await sharp({
      create: { width: 300, height: 300, channels: 3, background: '#c03020' },
    })
      .jpeg()
      .toFile(ruta('portada.jpg'));
    ffmpeg(
      '-i',
      ruta('ritmo.wav'),
      '-i',
      ruta('portada.jpg'),
      '-map',
      '0',
      '-map',
      '1',
      '-c:v',
      'copy',
      '-b:a',
      '256k',
      '-metadata',
      'title=  Río\tarriba ',
      '-disposition:v',
      'attached_pic',
      ruta('con-portada.mp3'),
    );
    const { r } = await procesar('con-portada.mp3');
    expect(r.titulo).toBe('Río arriba');
    expect(r.archivos).toContain('portada.webp');
    expect(r.colores?.primario).toMatch(/^#[0-9A-F]{6}$/);
  }, 60_000);
});

describe('beats', () => {
  it('mezcla la marca de voz cada 20 segundos', async () => {
    const { r, carpeta } = await procesar(
      'ritmo.wav',
      'beat',
      {},
      ruta('marca.m4a'),
    );
    expect(r.archivos).toEqual(['alta.m4a']);
    // A 880 Hz solo suena la marca: de los 3 a los 4 y de los 23 a los 24 segundos.
    const volumen = (desde: number) => {
      const s = spawnSync(programas.ffmpeg, [
        '-ss',
        String(desde),
        '-t',
        '0.6',
        '-i',
        join(carpeta, 'alta.m4a'),
        '-af',
        'bandpass=f=880:w=40,volumedetect',
        '-f',
        'null',
        '-',
      ]).stderr.toString();
      return Number(/mean_volume: (-?[\d.]+)/.exec(s)![1]);
    };
    expect(volumen(3.2)).toBeGreaterThan(volumen(10) + 15);
    expect(volumen(23.2)).toBeGreaterThan(volumen(10) + 15);
  }, 60_000);
});

describe('archivos que no se aceptan', () => {
  it('ni listas que apuntan a otros archivos, ni textos con nombre de audio', async () => {
    await writeFile(
      ruta('lista.mp3'),
      `#EXTM3U\n#EXTINF:1,\nfile:///${ruta('ritmo.wav')}\n#EXT-X-ENDLIST\n`,
    );
    await writeFile(
      ruta('concat.wav'),
      `ffconcat version 1.0\nfile '${ruta('ritmo.wav')}'\n`,
    );
    await writeFile(ruta('texto.wav'), 'RIFF1234WAVE esto no es audio');
    await copyFile(ruta('texto.wav'), ruta('texto.flac'));
    for (const n of ['lista.mp3', 'concat.wav', 'texto.wav', 'texto.flac'])
      expect(await motivoDe(procesar(n))).toBe('formato');
  });

  it('ni mudos, ni más largos de lo permitido', async () => {
    expect(await motivoDe(procesar('mudo.wav'))).toBe('vacio');
    expect(await motivoDe(procesar('ritmo.wav', 'marca-voz'))).toBe('largo');
  }, 30_000);

  it('ni imágenes SVG', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');
    expect(await motivoDe(procesarImagen(svg))).toBe('formato');
  });
});

describe('imágenes', () => {
  it('salen derechas, pequeñas y sin ubicación', async () => {
    const foto = await sharp({
      create: { width: 3000, height: 1000, channels: 3, background: '#2050a0' },
    })
      .withExif({
        IFD0: { Copyright: 'secreto', Orientation: '6' },
        IFD3: { GPSLatitude: '7/1 53/1 0/1' },
      })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const r = await procesarImagen(foto);
    expect(r.alto).toBe(1600);
    expect(r.ancho).toBeLessThan(r.alto);
    const datos = await sharp(r.webp).metadata();
    expect(datos.exif).toBeUndefined();
    expect(datos.format).toBe('webp');
  });
});
