import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { ALMACEN, type Almacen } from '../archivos/almacen.js';

const TIPOS: Record<string, string> = {
  webp: 'image/webp',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
};

/**
 * Muestra un archivo reportado dentro del panel, sin entregar nunca su dirección ni
 * dejarlo guardar: pasa por la API, que comprueba el permiso en cada petición.
 */
@Injectable()
export class Visor {
  constructor(@Inject(ALMACEN) private readonly almacen: Almacen) {}

  /** Solo lo puede pedir la página del panel: ni una pestaña nueva ni "Guardar enlace". */
  exigirDesdeElPanel(peticion: Request, clase: 'imagen' | 'audio'): void {
    const sitio = peticion.headers['sec-fetch-site'];
    const destino = peticion.headers['sec-fetch-dest'];
    if (
      sitio !== 'same-origin' ||
      destino !== (clase === 'audio' ? 'audio' : 'empty')
    )
      throw new ForbiddenException('Solo se puede ver dentro del panel.');
  }

  async mostrar(
    clave: string,
    peticion: Request,
    respuesta: Response,
  ): Promise<void> {
    const rango = /^bytes=(\d{1,12})-(\d{1,12})?$/.exec(
      peticion.headers.range ?? '',
    );
    const desde = Number(rango?.[1] ?? 0);
    const hasta = rango?.[2] === undefined ? undefined : Number(rango[2]);
    if (hasta !== undefined && hasta < desde) throw new NotFoundException();
    const trozo = await this.almacen.leer(clave, desde, hasta);
    if (!trozo) throw new NotFoundException('El archivo ya no está.');
    respuesta.status(rango ? 206 : 200).set({
      'Content-Type':
        TIPOS[clave.split('.').at(-1)!] ?? 'application/octet-stream',
      'Content-Length': String(trozo.hasta - desde + 1),
      'Accept-Ranges': 'bytes',
      // Nada queda guardado en el computador de quien modera.
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      ...(rango
        ? { 'Content-Range': `bytes ${desde}-${trozo.hasta}/${trozo.total}` }
        : {}),
    });
    // Si quien escucha adelanta, el navegador corta la petición: no es un error.
    await pipeline(trozo.datos, respuesta).catch(() => respuesta.destroy());
  }
}
