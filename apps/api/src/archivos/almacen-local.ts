import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { EN_MEMORIA } from '../base-datos/base-datos.js';
import {
  claveValida,
  DURACION_ESCRITURA_MS,
  DURACION_MS,
  inicioDeVentana,
  prefijoValido,
  type Almacen,
  type Parte,
  type Trozo,
} from './almacen.js';

const UUID = /^[0-9a-f-]{36}$/;
/** Tope de un archivo que deja el worker (un set sin pérdida de tres horas). */
const MAXIMO_ENTERO = 2 * 1024 ** 3;

/** SOLO DESARROLLO: una carpeta fuera del repositorio, servida por la API con firma. */
export class AlmacenLocal implements Almacen {
  readonly carpeta: string;
  private readonly partesEn: string;
  private readonly temporal: boolean;

  constructor(
    carpetaDatos: string,
    private readonly secreto: string,
  ) {
    this.temporal = carpetaDatos === EN_MEMORIA;
    this.carpeta = this.temporal
      ? mkdtempSync(join(tmpdir(), 'escena-archivos-'))
      : join(carpetaDatos, 'archivos');
    this.partesEn = join(this.carpeta, '.partes');
  }

  async guardar(clave: string, datos: Buffer): Promise<void> {
    if (!claveValida(clave)) throw new Error('Nombre de archivo no válido.');
    const ruta = join(this.carpeta, clave);
    await mkdir(dirname(ruta), { recursive: true });
    await writeFile(ruta, datos);
  }

  private firma(uso: string, vence: number): string {
    return createHmac('sha256', this.secreto)
      .update(`${uso}:${vence}`)
      .digest('base64url');
  }
  private firmaValida(uso: string, vence: number, firma: string): boolean {
    if (!(vence > Date.now())) return false;
    const esperada = Buffer.from(this.firma(uso, vence));
    const recibida = Buffer.from(firma);
    return (
      esperada.length === recibida.length && timingSafeEqual(esperada, recibida)
    );
  }

  async firmar(clave: string): Promise<string> {
    const vence = inicioDeVentana() + DURACION_MS;
    // "/api" es la misma dirección de la web (ver next.config.ts).
    return `/api/archivos/${vence}/${this.firma(`archivo:${clave}`, vence)}/${clave}`;
  }

  async leer(
    clave: string,
    desde: number,
    hasta?: number,
  ): Promise<Trozo | null> {
    if (!claveValida(clave)) return null;
    const archivo = join(this.carpeta, clave);
    const total = await stat(archivo).then(
      (s) => s.size,
      () => 0,
    );
    if (desde >= total) return null;
    const fin = Math.min(hasta ?? total - 1, total - 1);
    return {
      datos: createReadStream(archivo, { start: desde, end: fin }),
      hasta: fin,
      total,
    };
  }

  /** ¿La dirección es nuestra y no ha vencido? */
  comprobar(clave: string, vence: number, firma: string): boolean {
    return (
      claveValida(clave) && this.firmaValida(`archivo:${clave}`, vence, firma)
    );
  }

  async borrarCarpeta(prefijo: string): Promise<void> {
    if (!prefijoValido(prefijo)) throw new Error('Carpeta no válida.');
    await rm(join(this.carpeta, prefijo), { recursive: true, force: true });
  }

  // --- Escribir con firma: lo mismo que hace R2, para probar igual ---

  async firmarEscritura(clave: string): Promise<string> {
    const vence = Date.now() + DURACION_ESCRITURA_MS;
    const firma = this.firma(`escribir:${clave}`, vence);
    return `/api/archivos/entero/${vence}/${firma}/${clave}`;
  }

  async escribirEntero(
    clave: string,
    vence: number,
    firma: string,
    datos: Readable,
  ): Promise<boolean> {
    if (
      !claveValida(clave) ||
      !this.firmaValida(`escribir:${clave}`, vence, firma)
    )
      return false;
    return this.recibir(datos, join(this.carpeta, clave), MAXIMO_ENTERO);
  }

  async iniciarSubida(): Promise<string> {
    const subida = randomUUID();
    await mkdir(join(this.partesEn, subida), { recursive: true });
    return subida;
  }

  async firmarParte(
    _clave: string,
    subida: string,
    numero: number,
    tamano: number,
  ): Promise<string> {
    const vence = Date.now() + DURACION_ESCRITURA_MS;
    const firma = this.firma(`parte:${subida}:${numero}:${tamano}`, vence);
    return `/api/archivos/parte/${vence}/${firma}/${subida}/${numero}/${tamano}`;
  }

  async escribirParte(
    subida: string,
    numero: number,
    tamano: number,
    vence: number,
    firma: string,
    datos: Readable,
  ): Promise<boolean> {
    if (
      !UUID.test(subida) ||
      !this.firmaValida(`parte:${subida}:${numero}:${tamano}`, vence, firma)
    )
      return false;
    return this.recibir(
      datos,
      join(this.partesEn, subida, String(numero)),
      tamano,
      true,
    );
  }

  /** Escribe en un archivo aparte y lo pone en su sitio solo si llegó completo. */
  private async recibir(
    datos: Readable,
    destino: string,
    maximo: number,
    exacto = false,
  ): Promise<boolean> {
    let total = 0;
    const contar = new Transform({
      transform(trozo: Buffer, _codificacion, listo) {
        total += trozo.length;
        listo(total > maximo ? new Error('Demasiado grande.') : null, trozo);
      },
    });
    const temporal = `${destino}.${randomUUID()}.tmp`;
    await mkdir(dirname(destino), { recursive: true });
    try {
      await pipeline(datos, contar, createWriteStream(temporal));
      if (exacto && total !== maximo) return false;
      await rename(temporal, destino);
      return true;
    } catch {
      return false;
    } finally {
      await rm(temporal, { force: true });
    }
  }

  async partes(_clave: string, subida: string): Promise<Parte[]> {
    if (!UUID.test(subida)) return [];
    const carpeta = join(this.partesEn, subida);
    const nombres = await readdir(carpeta).catch(() => [] as string[]);
    const listas = await Promise.all(
      nombres
        .filter((n) => /^\d+$/.test(n))
        .map(async (n) => ({
          numero: Number(n),
          tamano: (await stat(join(carpeta, n))).size,
          etiqueta: n,
        })),
    );
    return listas.sort((a, b) => a.numero - b.numero);
  }

  async completarSubida(
    clave: string,
    subida: string,
    partes: Parte[],
  ): Promise<void> {
    if (!claveValida(clave) || !UUID.test(subida))
      throw new Error('Nombre de archivo no válido.');
    const destino = join(this.carpeta, clave);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, '');
    for (const p of partes)
      await pipeline(
        createReadStream(join(this.partesEn, subida, String(p.numero))),
        createWriteStream(destino, { flags: 'a' }),
      );
    await rm(join(this.partesEn, subida), { recursive: true, force: true });
  }

  /** La carpeta de las pruebas se borra al terminar. */
  cerrar(): void {
    if (this.temporal) rmSync(this.carpeta, { recursive: true, force: true });
  }
}
