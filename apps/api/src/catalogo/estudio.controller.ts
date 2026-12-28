import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  crearLanzamientoSchema,
  editarCancionSchema,
  editarLanzamientoSchema,
  idSchema,
  nuevoCreditoSchema,
  nuevoSetSchema,
  ordenCancionesSchema,
  publicarLanzamientoSchema,
  responderCreditoSchema,
  type ConId,
  type CrearLanzamiento,
  type CreditoRecibido,
  type EditarCancion,
  type EditarLanzamiento,
  type LanzamientoEstudio,
  type NuevoCredito,
  type NuevoSet,
  type OrdenCanciones,
  type PublicarLanzamiento,
  type ResponderCredito,
  type ResumenLanzamiento,
  type SetDj,
} from '@escena/tipos';
import { Roles, SesionActual, type Sesion } from '../comun/acceso/sesion.js';
import { MusicaService } from './musica.service.js';
import { SetsService } from './sets.service.js';

/** "Mi música". Cada servicio comprueba además que lo pedido sea de quien tiene la sesión. */
@Roles('artista')
@Controller('estudio')
export class EstudioController {
  constructor(
    private readonly musica: MusicaService,
    private readonly sets: SetsService,
  ) {}

  @Get('lanzamientos')
  listar(@SesionActual() { usuarioId }: Sesion): Promise<ResumenLanzamiento[]> {
    return this.musica.listar(usuarioId);
  }

  @Post('lanzamientos')
  crear(
    @Body({ schema: crearLanzamientoSchema }) { medios }: CrearLanzamiento,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.crear(usuarioId, medios);
  }

  @Get('lanzamientos/:id')
  uno(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.uno(usuarioId, id);
  }

  @Patch('lanzamientos/:id')
  editar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: editarLanzamientoSchema }) cambios: EditarLanzamiento,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.editar(usuarioId, id, cambios);
  }

  @Delete('lanzamientos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  borrar(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.musica.borrar(usuarioId, id);
  }

  @Post('lanzamientos/:id/canciones')
  agregar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: crearLanzamientoSchema }) { medios }: CrearLanzamiento,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.agregar(usuarioId, id, medios);
  }

  @Post('lanzamientos/:id/orden')
  @HttpCode(HttpStatus.NO_CONTENT)
  ordenar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: ordenCancionesSchema }) { canciones }: OrdenCanciones,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.musica.ordenar(usuarioId, id, canciones);
  }

  @Post('lanzamientos/:id/publicar')
  @HttpCode(HttpStatus.OK)
  publicar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: publicarLanzamientoSchema }) datos: PublicarLanzamiento,
    @SesionActual() { usuarioId }: Sesion,
    @Req() peticion: Request,
  ): Promise<LanzamientoEstudio> {
    return this.musica.publicar(
      usuarioId,
      id,
      datos,
      peticion.ip ?? 'desconocida',
    );
  }

  @Post('lanzamientos/:id/borrador')
  @HttpCode(HttpStatus.OK)
  aBorrador(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.aBorrador(usuarioId, id);
  }

  @Patch('canciones/:id')
  editarCancion(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: editarCancionSchema }) cambios: EditarCancion,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.editarCancion(usuarioId, id, cambios);
  }

  @Delete('canciones/:id')
  borrarCancion(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.borrarCancion(usuarioId, id);
  }

  @Post('canciones/:id/creditos')
  acreditar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: nuevoCreditoSchema }) credito: NuevoCredito,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.acreditar(usuarioId, id, credito);
  }

  @Get('creditos')
  creditos(@SesionActual() { usuarioId }: Sesion): Promise<CreditoRecibido[]> {
    return this.musica.creditosRecibidos(usuarioId);
  }

  @Post('creditos/:id/respuesta')
  @HttpCode(HttpStatus.NO_CONTENT)
  responder(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: responderCreditoSchema }) { confirma }: ResponderCredito,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.musica.responderCredito(usuarioId, id, confirma);
  }

  @Delete('creditos/:id')
  quitarCredito(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<LanzamientoEstudio> {
    return this.musica.quitarCredito(usuarioId, id);
  }

  @Get('sets')
  listarSets(@SesionActual() { usuarioId }: Sesion): Promise<SetDj[]> {
    return this.sets.propios(usuarioId);
  }

  @Post('sets')
  async crearSet(
    @Body({ schema: nuevoSetSchema }) datos: NuevoSet,
    @SesionActual() { usuarioId }: Sesion,
    @Req() peticion: Request,
  ): Promise<SetDj[]> {
    await this.sets.crear(usuarioId, datos, peticion.ip ?? 'desconocida');
    return this.sets.propios(usuarioId);
  }

  @Delete('sets/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  borrarSet(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.sets.borrar(usuarioId, id);
  }
}
