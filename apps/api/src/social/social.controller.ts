import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  cursorSchema,
  idSchema,
  nuevaPublicacionSchema,
  nuevoComentarioSchema,
  type ComentarioBase,
  type ComunidadArtista,
  type ConId,
  type Cursor,
  type FechasSeguidos,
  type NuevaPublicacion,
  type NuevoComentario,
  type PaginaComentarios,
  type PaginaNotificaciones,
  type PaginaPublicaciones,
  type Publicacion,
  type ResumenArtista,
} from '@escena/tipos';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import type { Lector } from '../comun/acceso/lector.js';
import { LectorActual, Roles } from '../comun/acceso/sesion.js';
import { PublicaConLector } from '../comun/publica.decorator.js';
import { ComentariosService } from './comentarios.service.js';
import { NotificacionesService } from './notificaciones.service.js';
import { PublicacionesService } from './publicaciones.service.js';
import { SeguidosService } from './seguidos.service.js';

/** En las rutas sin @PublicaConLector() la guardia ya exigió sesión: hay usuarioId. */
@Controller()
export class SocialController {
  constructor(
    private readonly catalogo: CatalogoService,
    private readonly seguidos: SeguidosService,
    private readonly publicaciones: PublicacionesService,
    private readonly comentarios: ComentariosService,
    private readonly notificaciones: NotificacionesService,
  ) {}

  // --- Públicas declaradas ---

  @PublicaConLector()
  @Get('comunidad/:id')
  async comunidad(
    @Param({ schema: idSchema }) { id }: ConId,
    @Query({ schema: cursorSchema }) { antes }: Cursor,
    @LectorActual() lector: Lector,
  ): Promise<ComunidadArtista> {
    if (!(await this.catalogo.resumenes([id])).has(id))
      throw new NotFoundException('No encontramos este artista.');
    return {
      seguidores: await this.seguidos.seguidores(id),
      publicaciones: await this.publicaciones.deArtista(id, lector, antes),
    };
  }

  @PublicaConLector()
  @Get('publicaciones/:id')
  publicacion(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<Publicacion> {
    return this.publicaciones.una(id, lector);
  }

  @PublicaConLector()
  @Get('publicaciones/:id/comentarios')
  listarComentarios(
    @Param({ schema: idSchema }) { id }: ConId,
    @Query({ schema: cursorSchema }) { antes }: Cursor,
    @LectorActual() lector: Lector,
  ): Promise<PaginaComentarios> {
    return this.comentarios.listar(id, lector, antes);
  }

  // --- Con sesión ---

  @Get('inicio')
  inicio(
    @Query({ schema: cursorSchema }) { antes }: Cursor,
    @LectorActual() lector: Lector,
  ): Promise<PaginaPublicaciones> {
    return this.publicaciones.inicio(lector, antes);
  }

  @Get('inicio/fechas')
  fechas(@LectorActual() lector: Lector): Promise<FechasSeguidos> {
    return this.seguidos.proximasFechas(lector.usuarioId!);
  }

  @Get('seguidos')
  listarSeguidos(@LectorActual() lector: Lector): Promise<ResumenArtista[]> {
    return this.seguidos.listar(lector.usuarioId!);
  }

  @Post('seguidos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  seguir(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.seguidos.seguir(lector.usuarioId!, id);
  }

  @Delete('seguidos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  dejarDeSeguir(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.seguidos.dejar(lector.usuarioId!, id);
  }

  @Roles('artista')
  @Post('estudio/publicaciones')
  crearPublicacion(
    @Body({ schema: nuevaPublicacionSchema }) datos: NuevaPublicacion,
    @LectorActual() lector: Lector,
  ): Promise<Publicacion> {
    return this.publicaciones.crear(lector.usuarioId!, datos, lector);
  }

  @Roles('artista')
  @Delete('estudio/publicaciones/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  borrarPublicacion(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.publicaciones.borrar(lector.usuarioId!, id);
  }

  @Post('publicaciones/:id/reaccion')
  @HttpCode(HttpStatus.NO_CONTENT)
  reaccionar(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.publicaciones.reaccionar(id, lector, true);
  }

  @Delete('publicaciones/:id/reaccion')
  @HttpCode(HttpStatus.NO_CONTENT)
  quitarReaccion(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.publicaciones.reaccionar(id, lector, false);
  }

  @Post('publicaciones/:id/comentarios')
  comentar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: nuevoComentarioSchema }) datos: NuevoComentario,
    @LectorActual() lector: Lector,
  ): Promise<ComentarioBase> {
    return this.comentarios.crear(id, lector, datos);
  }

  @Delete('comentarios/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  borrarComentario(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.comentarios.borrar(id, lector);
  }

  @Post('comentarios/:id/reaccion')
  @HttpCode(HttpStatus.NO_CONTENT)
  reaccionarComentario(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.comentarios.reaccionar(id, lector, true);
  }

  @Delete('comentarios/:id/reaccion')
  @HttpCode(HttpStatus.NO_CONTENT)
  quitarReaccionComentario(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.comentarios.reaccionar(id, lector, false);
  }

  @Get('notificaciones')
  listarNotificaciones(
    @Query({ schema: cursorSchema }) { antes }: Cursor,
    @LectorActual() lector: Lector,
  ): Promise<PaginaNotificaciones> {
    return this.notificaciones.listar(lector, antes);
  }

  @Get('notificaciones/sin-leer')
  async sinLeer(@LectorActual() lector: Lector): Promise<{ sinLeer: number }> {
    return { sinLeer: await this.notificaciones.sinLeer(lector) };
  }

  @Post('notificaciones/leidas')
  @HttpCode(HttpStatus.NO_CONTENT)
  marcarTodas(@LectorActual() lector: Lector): Promise<void> {
    return this.notificaciones.marcarLeidas(lector);
  }

  @Post('notificaciones/:id/leida')
  @HttpCode(HttpStatus.NO_CONTENT)
  marcarUna(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.notificaciones.marcarLeidas(lector, id);
  }
}
