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
} from '@nestjs/common';
import {
  agregarCancionSchema,
  crearPlaylistSchema,
  editarPlaylistSchema,
  idSchema,
  ordenPlaylistSchema,
  type AgregarCancion,
  type CancionConContexto,
  type ConId,
  type CrearPlaylist,
  type EditarPlaylist,
  type Marcas,
  type OrdenPlaylist,
  type Playlist,
  type ResumenPlaylist,
} from '@escena/tipos';
import { z } from 'zod';
import type { Lector } from '../comun/acceso/lector.js';
import { LectorActual } from '../comun/acceso/sesion.js';
import { PublicaConLector } from '../comun/publica.decorator.js';
import { SeguidosService } from '../social/seguidos.service.js';
import { ColeccionService } from './coleccion.service.js';

const playlistYCancionSchema = z.object({
  id: z.uuid(),
  cancionId: z.uuid(),
});
type PlaylistYCancion = z.infer<typeof playlistYCancionSchema>;

/** Mi colección. Todo exige sesión, salvo ver una playlist pública. */
@Controller()
export class ColeccionController {
  constructor(
    private readonly coleccion: ColeccionService,
    private readonly seguidos: SeguidosService,
  ) {}

  @Get('coleccion/marcas')
  async marcas(@LectorActual() lector: Lector): Promise<Marcas> {
    return {
      artistas: await this.seguidos.ids(lector.usuarioId!),
      canciones: await this.coleccion.idsGuardadas(lector.usuarioId!),
    };
  }

  @Get('coleccion/canciones')
  guardadas(@LectorActual() lector: Lector): Promise<CancionConContexto[]> {
    return this.coleccion.listarGuardadas(lector);
  }

  @Post('coleccion/canciones/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  guardar(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.coleccion.guardar(lector, id);
  }

  @Delete('coleccion/canciones/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  quitarGuardada(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.coleccion.quitarGuardada(lector, id);
  }

  @Get('playlists')
  misPlaylists(@LectorActual() lector: Lector): Promise<ResumenPlaylist[]> {
    return this.coleccion.misPlaylists(lector);
  }

  @Post('playlists')
  crear(
    @Body({ schema: crearPlaylistSchema }) datos: CrearPlaylist,
    @LectorActual() lector: Lector,
  ): Promise<{ id: string }> {
    return this.coleccion.crear(lector, datos);
  }

  @PublicaConLector()
  @Get('playlists/:id')
  ver(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<Playlist> {
    return this.coleccion.ver(id, lector);
  }

  @Patch('playlists/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  editar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: editarPlaylistSchema }) cambios: EditarPlaylist,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.coleccion.editar(id, lector, cambios);
  }

  @Delete('playlists/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  borrar(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.coleccion.borrar(id, lector);
  }

  @Post('playlists/:id/canciones')
  @HttpCode(HttpStatus.NO_CONTENT)
  agregar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: agregarCancionSchema }) { cancionId }: AgregarCancion,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.coleccion.agregar(id, lector, cancionId);
  }

  @Delete('playlists/:id/canciones/:cancionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  quitar(
    @Param({ schema: playlistYCancionSchema })
    { id, cancionId }: PlaylistYCancion,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.coleccion.quitar(id, lector, cancionId);
  }

  @Patch('playlists/:id/orden')
  @HttpCode(HttpStatus.NO_CONTENT)
  ordenar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: ordenPlaylistSchema }) { canciones }: OrdenPlaylist,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    return this.coleccion.ordenar(id, lector, canciones);
  }
}
