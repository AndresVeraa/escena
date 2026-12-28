import { existsSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { leerEntorno, secretoWorker } from './entorno.ts';
import { correr } from './ffmpeg.ts';
import { ClienteApi, hacer } from './trabajo.ts';

/** Sin nombres de archivo ni mensajes de otros programas: solo qué pasó. */
const anotar = (texto: string) =>
  console.log(`[worker] ${new Date().toISOString()} ${texto}`);

if (existsSync('.env')) process.loadEnvFile('.env');
const entorno = leerEntorno(process.env);
const programas = { ffmpeg: entorno.FFMPEG, ffprobe: entorno.FFPROBE };
const local = entorno.NODE_ENV !== 'production';

try {
  await correr(programas.ffmpeg, ['-version']);
  await correr(programas.ffprobe, ['-version']);
} catch {
  console.error(
    '[worker] No encontré ffmpeg. En Windows: winget install Gyan.FFmpeg, y vuelve a abrir la ventana.',
  );
  process.exit(1);
}

let seguir = true;
const detener = new AbortController();
for (const senal of ['SIGTERM', 'SIGINT'] as const)
  process.on(senal, () => {
    // Termina el trabajo que tiene entre manos y no toma otro; a la segunda, sale ya.
    if (!seguir) process.exit(1);
    seguir = false;
    detener.abort();
  });
const pausa = (ms: number) =>
  esperar(ms, undefined, { signal: detener.signal }).catch(() => {});

anotar('Listo para trabajar.');
let fallas = 0;
while (seguir) {
  try {
    const secreto = secretoWorker(entorno);
    const api = secreto ? new ClienteApi(entorno.API_URL, secreto) : null;
    const trabajo = await api?.tomar();
    if (!api || !trabajo) {
      fallas = 0;
      await pausa(local ? 1500 : 4000);
      continue;
    }
    const inicio = Date.now();
    let como: string;
    try {
      como = await hacer(trabajo, api, programas);
    } catch (e) {
      como = `falló (${e instanceof Error ? e.name : 'error'})`;
      await api.fallo(trabajo, 'interno');
    }
    anotar(
      `${trabajo.proposito} ${trabajo.id}: ${como} en ${Math.round((Date.now() - inicio) / 1000)} s`,
    );
    fallas = 0;
  } catch {
    // La API está apagada o reiniciándose: se espera cada vez un poco más.
    if (++fallas === 5) anotar('No logro hablar con la API. Sigo intentando.');
    await pausa(Math.min(30_000, 1000 * 2 ** Math.min(fallas, 5)));
  }
}
anotar('Apagado.');
