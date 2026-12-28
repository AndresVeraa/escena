import { spawn } from 'node:child_process';
import type { FormatoAudio } from './formatos.ts';

export type Programas = { ffmpeg: string; ffprobe: string };

/** Lo que tarda como máximo un paso. Menos que el tiempo que la API espera sin noticias. */
const TIEMPO_MAXIMO_MS = 20 * 60_000;
const MAXIMO_TEXTO = 2_000_000;

/**
 * Lo que va antes de cada archivo que subió alguien: solo puede leer ese archivo (ni la
 * red ni listas de otros), con el lector que le toca y con la memoria limitada.
 */
export const entrada = (formato: FormatoAudio, ruta: string): string[] => [
  '-protocol_whitelist',
  'file,pipe',
  '-f',
  formato,
  '-i',
  ruta,
];

export class FalloPrograma extends Error {}

type Opciones = {
  senal?: AbortSignal;
  /** Recibe la salida por pedazos, sin guardarla toda en la memoria. */
  alLlegar?: (trozo: Buffer) => void;
};

/** Corre ffmpeg o ffprobe sin consola, sin variables de entorno y con tiempo límite. */
export function correr(
  programa: string,
  argumentos: string[],
  { senal, alLlegar }: Opciones = {},
): Promise<{ salida: Buffer; registro: string }> {
  return new Promise((bien, mal) => {
    const proceso = spawn(programa, argumentos, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      // Solo lo mínimo para encontrarlo: nada de secretos.
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
      signal: senal
        ? AbortSignal.any([senal, AbortSignal.timeout(TIEMPO_MAXIMO_MS)])
        : AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      killSignal: 'SIGKILL',
    });
    const trozos: Buffer[] = [];
    let largo = 0;
    let registro = '';
    proceso.stdout.on('data', (t: Buffer) => {
      if (alLlegar) return alLlegar(t);
      largo += t.length;
      if (largo > 40 * 1024 * 1024) proceso.kill('SIGKILL');
      else trozos.push(t);
    });
    proceso.stderr.on('data', (t: Buffer) => {
      if (registro.length < MAXIMO_TEXTO) registro += t.toString();
    });
    proceso.on('error', mal);
    proceso.on('close', (codigo) => {
      if (codigo === 0) bien({ salida: Buffer.concat(trozos), registro });
      else mal(new FalloPrograma(`El programa terminó con ${codigo}.`));
    });
  });
}

/** Opciones comunes: sin preguntas, sin banner y sin reservar bloques enormes. */
export const COMUNES = [
  '-nostdin',
  '-hide_banner',
  '-nostats',
  '-max_alloc',
  String(256 * 1024 * 1024),
  '-threads',
  '2',
];
