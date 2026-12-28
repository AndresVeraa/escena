import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import {
  SALIDAS,
  TAMANO_MAXIMO,
  trabajoSchema,
  type FalloMedio,
  type ResultadoMedio,
  type Trabajo,
} from '@escena/tipos';
import { procesarAudio } from './audio.ts';
import { ArchivoInvalido } from './errores.ts';
import type { Programas } from './ffmpeg.ts';
import { procesarImagen } from './imagen.ts';

const MINUTO = 60_000;

/** Habla con la API por las rutas /interno, que solo aceptan el secreto del worker. */
export class ClienteApi {
  private readonly api: string;
  private readonly secreto: string;
  constructor(api: string, secreto: string) {
    this.api = api.replace(/\/$/, '');
    this.secreto = secreto;
  }

  private pedir(ruta: string, cuerpo?: object): Promise<Response> {
    return fetch(`${this.api}/interno/medios/${ruta}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secreto}`,
        ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
      },
      body: cuerpo && JSON.stringify(cuerpo),
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    });
  }

  async tomar(): Promise<Trabajo | null> {
    const r = await this.pedir('tomar');
    if (r.status === 204) return null;
    if (!r.ok)
      throw new Error(`La API respondió ${r.status} al pedir trabajo.`);
    return trabajoSchema.parse(await r.json());
  }

  /** false: el trabajo ya no es de este worker. */
  async sigo(t: Trabajo): Promise<boolean> {
    const r = await this.pedir(`${t.id}/sigo`, { intento: t.intento });
    return r.status !== 409;
  }

  listo = (t: Trabajo, resultado: ResultadoMedio) =>
    this.cerrar(`${t.id}/listo`, { intento: t.intento, resultado });
  fallo = (t: Trabajo, motivo: FalloMedio) =>
    this.cerrar(`${t.id}/fallo`, { intento: t.intento, motivo });

  private async cerrar(ruta: string, cuerpo: object): Promise<void> {
    const r = await this.pedir(ruta, cuerpo);
    // 409: lo borraron o lo tomó otro mientras tanto. No hay nada que hacer.
    if (!r.ok && r.status !== 409)
      throw new Error(`La API respondió ${r.status} al cerrar el trabajo.`);
  }

  /** En desarrollo los archivos los sirve la misma API, con direcciones sin dominio. */
  private direccion(url: string): string {
    return url.startsWith('/api/') ? this.api + url.slice(4) : url;
  }

  async bajar(url: string, destino: string, maximo: number): Promise<void> {
    const r = await fetch(this.direccion(url), {
      redirect: 'error',
      signal: AbortSignal.timeout(10 * MINUTO),
    });
    if (!r.ok || !r.body) throw new Error(`No se pudo bajar (${r.status}).`);
    let total = 0;
    await pipeline(
      Readable.fromWeb(r.body as ReadableStream<Uint8Array>),
      new Transform({
        transform(trozo: Buffer, _c, listo) {
          total += trozo.length;
          listo(
            total > maximo ? new Error('Más grande de lo esperado.') : null,
            trozo,
          );
        },
      }),
      createWriteStream(destino),
    );
  }

  async subir(url: string, origen: string, tipo: string): Promise<void> {
    const { size } = await stat(origen);
    const r = await fetch(this.direccion(url), {
      method: 'PUT',
      headers: { 'Content-Type': tipo, 'Content-Length': String(size) },
      body: Readable.toWeb(createReadStream(origen)) as RequestInit['body'],
      duplex: 'half',
      redirect: 'error',
      signal: AbortSignal.timeout(10 * MINUTO),
    } as RequestInit);
    if (!r.ok) throw new Error(`No se pudo guardar (${r.status}).`);
  }
}

/** Hace un trabajo completo en una carpeta temporal, que siempre se borra. */
export async function hacer(
  t: Trabajo,
  api: ClienteApi,
  programas: Programas,
  cadaLatido = MINUTO,
): Promise<'lista' | FalloMedio> {
  const carpeta = await mkdtemp(join(tmpdir(), 'escena-worker-'));
  // Mientras trabaja le avisa a la API; si perdió el trabajo, se detiene.
  const parar = new AbortController();
  const latido = setInterval(() => {
    api.sigo(t).then(
      (mio) => {
        if (!mio) parar.abort();
      },
      () => {}, // Una falla de red suelta no importa: hay otro aviso en un minuto.
    );
  }, cadaLatido);
  try {
    const resultado = await procesar(t, api, programas, carpeta, parar.signal);
    for (const nombre of resultado.archivos)
      await api.subir(
        t.salidas[nombre],
        join(carpeta, nombre),
        SALIDAS[nombre],
      );
    await api.listo(t, resultado);
    return 'lista';
  } catch (e) {
    if (!(e instanceof ArchivoInvalido)) throw e;
    await api.fallo(t, e.motivo);
    return e.motivo;
  } finally {
    clearInterval(latido);
    await rm(carpeta, { recursive: true, force: true, maxRetries: 5 });
  }
}

async function procesar(
  t: Trabajo,
  api: ClienteApi,
  programas: Programas,
  carpeta: string,
  senal: AbortSignal,
): Promise<ResultadoMedio> {
  const original = join(carpeta, 'original.bin');
  await api.bajar(
    t.original,
    original,
    Math.min(t.tamano, TAMANO_MAXIMO[t.proposito]),
  );
  if (t.proposito === 'imagen') {
    const { webp, ...datos } = await procesarImagen(await readFile(original));
    await writeFile(join(carpeta, 'imagen.webp'), webp);
    return { clase: 'imagen', archivos: ['imagen.webp'], ...datos };
  }
  const marcaVoz = t.marcaVoz ? join(carpeta, 'marca.m4a') : null;
  if (marcaVoz)
    await api.bajar(t.marcaVoz!, marcaVoz, TAMANO_MAXIMO['marca-voz']);
  return procesarAudio({
    proposito: t.proposito,
    opciones: t.opciones,
    original,
    marcaVoz,
    carpeta,
    programas,
    senal,
  });
}
