import {
  Controller,
  Get,
  Global,
  Inject,
  Module,
  NotFoundException,
  Param,
  Put,
  Req,
  Res,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Publica } from '../comun/publica.decorator.js';
import { soloDesarrollo } from '../comun/solo-desarrollo.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { SECRETO } from '../config/secreto.js';
import { ALMACEN, type Almacen } from './almacen.js';
import { AlmacenLocal } from './almacen-local.js';
import { AlmacenR2 } from './almacen-r2.js';

export function crearAlmacen(entorno: Entorno, secreto: string): Almacen {
  const { R2_CUENTA, R2_CLAVE_ID, R2_CLAVE_SECRETA, R2_BUCKET } = entorno;
  if (R2_CUENTA && R2_CLAVE_ID && R2_CLAVE_SECRETA && R2_BUCKET)
    return new AlmacenR2({
      cuenta: R2_CUENTA,
      claveId: R2_CLAVE_ID,
      claveSecreta: R2_CLAVE_SECRETA,
      bucket: R2_BUCKET,
    });
  return soloDesarrollo(
    entorno,
    'La carpeta de archivos',
    () => new AlmacenLocal(entorno.CARPETA_DATOS, secreto),
  );
}

@Controller('archivos')
export class ArchivosController {
  constructor(@Inject(ALMACEN) private readonly almacen: Almacen) {}

  /** Las tres rutas son SOLO DESARROLLO: el permiso es la firma, igual que en R2. En producción, 404. */
  @Publica()
  @Get(':vence/:firma/*clave')
  leer(
    @Param('vence') vence: string,
    @Param('firma') firma: string,
    @Param('clave') partes: string[] | string,
    @Res() respuesta: Response,
  ): void {
    const clave = Array.isArray(partes) ? partes.join('/') : partes;
    if (
      !(this.almacen instanceof AlmacenLocal) ||
      !this.almacen.comprobar(clave, Number(vence), firma)
    )
      throw new NotFoundException();
    respuesta.setHeader('Cache-Control', 'private, max-age=3600');
    // sendFile atiende las peticiones por partes (Range), que necesita el reproductor.
    respuesta.sendFile(clave, { root: this.almacen.carpeta }, (error) => {
      if (error && !respuesta.headersSent) respuesta.status(404).end();
    });
  }

  @Publica()
  @Put('parte/:vence/:firma/:subida/:numero/:tamano')
  async parte(
    @Param() p: Record<string, string>,
    @Req() peticion: Request,
  ): Promise<void> {
    if (
      !(this.almacen instanceof AlmacenLocal) ||
      !(await this.almacen.escribirParte(
        p.subida!,
        Number(p.numero),
        Number(p.tamano),
        Number(p.vence),
        p.firma!,
        peticion,
      ))
    )
      throw new NotFoundException();
  }

  @Publica()
  @Put('entero/:vence/:firma/*clave')
  async entero(
    @Param('vence') vence: string,
    @Param('firma') firma: string,
    @Param('clave') partes: string[] | string,
    @Req() peticion: Request,
  ): Promise<void> {
    const clave = Array.isArray(partes) ? partes.join('/') : partes;
    if (
      !(this.almacen instanceof AlmacenLocal) ||
      !(await this.almacen.escribirEntero(
        clave,
        Number(vence),
        firma,
        peticion,
      ))
    )
      throw new NotFoundException();
  }
}

@Global()
@Module({
  controllers: [ArchivosController],
  providers: [
    { provide: ALMACEN, inject: [ENTORNO, SECRETO], useFactory: crearAlmacen },
  ],
  exports: [ALMACEN],
})
export class ArchivosModule implements OnApplicationShutdown {
  constructor(@Inject(ALMACEN) private readonly almacen: Almacen) {}

  onApplicationShutdown(): void {
    if (this.almacen instanceof AlmacenLocal) this.almacen.cerrar();
  }
}
