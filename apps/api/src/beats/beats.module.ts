import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Module,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  crearBeatSchema,
  editarBeatSchema,
  filtrosBeatsSchema,
  idSchema,
  publicarBeatSchema,
  type BeatPropio,
  type ConId,
  type CrearBeat,
  type EditarBeat,
  type FiltrosBeats,
  type PaginaBeats,
  type PublicarBeat,
} from '@escena/tipos';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { Roles, SesionActual, type Sesion } from '../comun/acceso/sesion.js';
import { BeatsService } from './beats.service.js';

/** Un oyente no ve nada de esto: ni el catálogo ni las muestras. */
@Roles('artista')
@Controller('estudio/beats')
export class BeatsController {
  constructor(private readonly beats: BeatsService) {}

  @Get()
  catalogo(
    @Query({ schema: filtrosBeatsSchema }) filtros: FiltrosBeats,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<PaginaBeats> {
    return this.beats.catalogo(filtros, usuarioId);
  }

  @Get('mios')
  propios(@SesionActual() { usuarioId }: Sesion): Promise<BeatPropio[]> {
    return this.beats.propios(usuarioId);
  }

  @Post()
  crear(
    @Body({ schema: crearBeatSchema }) { medioId }: CrearBeat,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<BeatPropio> {
    return this.beats.crear(usuarioId, medioId);
  }

  @Get(':id')
  uno(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<BeatPropio> {
    return this.beats.uno(usuarioId, id);
  }

  @Patch(':id')
  editar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: editarBeatSchema }) cambios: EditarBeat,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<BeatPropio> {
    return this.beats.editar(usuarioId, id, cambios);
  }

  @Post(':id/publicar')
  @HttpCode(HttpStatus.OK)
  publicar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: publicarBeatSchema }) datos: PublicarBeat,
    @SesionActual() { usuarioId }: Sesion,
    @Req() peticion: Request,
  ): Promise<BeatPropio> {
    return this.beats.publicar(
      usuarioId,
      id,
      datos,
      peticion.ip ?? 'desconocida',
    );
  }

  @Post(':id/retirar')
  @HttpCode(HttpStatus.OK)
  retirar(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<BeatPropio> {
    return this.beats.retirar(usuarioId, id);
  }

  @Post(':id/proteger')
  @HttpCode(HttpStatus.OK)
  proteger(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<BeatPropio> {
    return this.beats.proteger(usuarioId, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  borrar(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.beats.borrar(usuarioId, id);
  }
}

@Module({
  imports: [CatalogoModule],
  controllers: [BeatsController],
  providers: [BeatsService],
  exports: [BeatsService],
})
export class BeatsModule {}
