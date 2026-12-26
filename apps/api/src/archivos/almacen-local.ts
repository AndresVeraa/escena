import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { EN_MEMORIA } from '../base-datos/base-datos.js';
import {
  claveValida,
  DURACION_MS,
  inicioDeVentana,
  type Almacen,
} from './almacen.js';

/** SOLO DESARROLLO: una carpeta fuera del repositorio, servida por la API con firma. */
export class AlmacenLocal implements Almacen {
  readonly carpeta: string;
  private readonly temporal: boolean;

  constructor(
    carpetaDatos: string,
    private readonly secreto: string,
  ) {
    this.temporal = carpetaDatos === EN_MEMORIA;
    this.carpeta = this.temporal
      ? mkdtempSync(join(tmpdir(), 'escena-archivos-'))
      : join(carpetaDatos, 'archivos');
  }

  async guardar(clave: string, datos: Buffer): Promise<void> {
    if (!claveValida(clave)) throw new Error('Nombre de archivo no válido.');
    const ruta = join(this.carpeta, clave);
    await mkdir(dirname(ruta), { recursive: true });
    await writeFile(ruta, datos);
  }

  private firma(clave: string, vence: number): string {
    return createHmac('sha256', this.secreto)
      .update(`archivo:${vence}:${clave}`)
      .digest('base64url');
  }

  async firmar(clave: string): Promise<string> {
    const vence = inicioDeVentana() + DURACION_MS;
    // "/api" es la misma dirección de la web (ver next.config.ts).
    return `/api/archivos/${vence}/${this.firma(clave, vence)}/${clave}`;
  }

  /** ¿La dirección es nuestra y no ha vencido? */
  comprobar(clave: string, vence: number, firma: string): boolean {
    if (!claveValida(clave) || !(vence > Date.now())) return false;
    const esperada = Buffer.from(this.firma(clave, vence));
    const recibida = Buffer.from(firma);
    return (
      esperada.length === recibida.length && timingSafeEqual(esperada, recibida)
    );
  }

  /** La carpeta de las pruebas se borra al terminar. */
  cerrar(): void {
    if (this.temporal) rmSync(this.carpeta, { recursive: true, force: true });
  }
}
