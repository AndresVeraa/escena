import { timingSafeEqual } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  Global,
  HttpCode,
  HttpStatus,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Res,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  idSchema,
  latidoTrabajoSchema,
  nuevoMedioSchema,
  trabajoFallidoSchema,
  trabajoListoSchema,
  type ConId,
  type EstadoDeMedio,
  type LatidoTrabajo,
  type NuevoMedio,
  type Subida,
  type Trabajo,
  type TrabajoFallido,
  type TrabajoListo,
} from '@escena/tipos';
import { Roles, SesionActual, type Sesion } from '../comun/acceso/sesion.js';
import { NoEsActividad } from '../comun/actividad.js';
import { Publica } from '../comun/publica.decorator.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { SECRETO, secretoDelWorker } from '../config/secreto.js';
import { MediosService } from './medios.service.js';

/** Solo creadores: subir archivos cuesta espacio y procesamiento. */
@Roles('artista')
@Controller('estudio/medios')
export class MediosController {
  constructor(private readonly medios: MediosService) {}

  @Post()
  crear(
    @Body({ schema: nuevoMedioSchema }) datos: NuevoMedio,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<Subida> {
    return this.medios.crear(usuarioId, datos);
  }

  @Get(':id/subida')
  subida(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<Subida> {
    return this.medios.subida(usuarioId, id);
  }

  @Post(':id/completar')
  @HttpCode(HttpStatus.NO_CONTENT)
  completar(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.medios.completar(usuarioId, id);
  }

  @Get(':id')
  estado(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<EstadoDeMedio> {
    return this.medios.estado(usuarioId, id);
  }
}

/** Solo pasa el worker. A los demás se les responde como si la ruta no existiera. */
@Injectable()
export class GuardiaWorker implements CanActivate {
  private readonly esperado: Buffer;

  constructor(
    @Inject(ENTORNO) entorno: Entorno,
    @Inject(SECRETO) secreto: string,
  ) {
    this.esperado = Buffer.from(`Bearer ${secretoDelWorker(entorno, secreto)}`);
  }

  canActivate(contexto: ExecutionContext): boolean {
    const { headers } = contexto.switchToHttp().getRequest<Request>();
    const recibido = Buffer.from(headers.authorization ?? '');
    if (
      recibido.length !== this.esperado.length ||
      !timingSafeEqual(recibido, this.esperado)
    )
      throw new NotFoundException();
    return true;
  }
}

/** Pública para la guardia de sesiones; el permiso es el secreto del worker. */
@Publica()
@UseGuards(GuardiaWorker)
@Controller('interno/medios')
export class TrabajosController {
  constructor(private readonly medios: MediosService) {}

  @NoEsActividad()
  @Post('tomar')
  @HttpCode(HttpStatus.OK)
  async tomar(
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<Trabajo | undefined> {
    const trabajo = await this.medios.tomarSiHay();
    if (trabajo) return trabajo;
    respuesta.status(HttpStatus.NO_CONTENT);
  }

  @Post(':id/sigo')
  @HttpCode(HttpStatus.NO_CONTENT)
  sigo(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: latidoTrabajoSchema }) { intento }: LatidoTrabajo,
  ): Promise<void> {
    return this.medios.renovar(id, intento);
  }

  @Post(':id/listo')
  @HttpCode(HttpStatus.NO_CONTENT)
  listo(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: trabajoListoSchema }) datos: TrabajoListo,
  ): Promise<void> {
    return this.medios.terminar(id, datos);
  }

  @Post(':id/fallo')
  @HttpCode(HttpStatus.NO_CONTENT)
  fallo(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: trabajoFallidoSchema }) datos: TrabajoFallido,
  ): Promise<void> {
    return this.medios.fallar(id, datos);
  }
}

@Global()
@Module({
  controllers: [MediosController, TrabajosController],
  providers: [MediosService],
  exports: [MediosService],
})
export class MediosModule {}
