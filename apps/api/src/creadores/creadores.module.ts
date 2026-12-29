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
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  buscarCreadorSchema,
  editarPerfilSchema,
  idSchema,
  nuevaFotoPrensaSchema,
  slugArtistaSchema,
  solicitudCreadorSchema,
  type BuscarCreador,
  type ConId,
  type CreadorEncontrado,
  type EditarPerfil,
  type InvitacionPropia,
  type KitPrensa,
  type MiEstudio,
  type NuevaFotoPrensa,
  type PerfilEstudio,
  type PerfilParaCreadores,
  type SolicitudCreador,
} from '@escena/tipos';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { PerfilService } from '../catalogo/perfil.service.js';
import { Roles, SesionActual, type Sesion } from '../comun/acceso/sesion.js';
import { Limites } from '../comun/limites/limites.js';
import { ipDe } from '../cuentas/autenticacion.js';
import {
  InvitacionesModule,
  InvitacionesService,
} from '../invitaciones/invitaciones.module.js';
import { CreadoresService } from './creadores.service.js';

@Controller('estudio')
@Roles('artista')
export class CreadoresController {
  constructor(
    private readonly creadores: CreadoresService,
    private readonly perfiles: PerfilService,
    private readonly invitaciones: InvitacionesService,
    private readonly limites: Limites,
  ) {}

  /** ¿Se registró con código? Entonces el formulario no se lo pide otra vez. */
  @Roles('fan')
  @Get('solicitud')
  async invitacion(
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<InvitacionPropia> {
    return { invitado: await this.invitaciones.tieneApartado(usuarioId) };
  }

  /** Pedir la cuenta de creador. Con la anterior, las únicas del estudio para oyentes. */
  @Roles('fan')
  @Post('solicitud')
  solicitar(
    @Body({ schema: solicitudCreadorSchema }) datos: SolicitudCreador,
    @SesionActual() sesion: Sesion,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<MiEstudio> {
    return this.creadores.solicitar(
      sesion,
      datos,
      ipDe(peticion),
      peticion,
      respuesta,
    );
  }

  @Get('yo')
  async yo(@SesionActual() { usuarioId }: Sesion): Promise<MiEstudio> {
    return this.perfiles.resumenEstudio(await this.perfiles.propio(usuarioId));
  }

  /** Le pidieron cambios, los hizo y quiere que lo miren otra vez. */
  @Post('revision')
  @HttpCode(HttpStatus.NO_CONTENT)
  async pedirRevision(@SesionActual() { usuarioId }: Sesion): Promise<void> {
    await this.limites.exigir('pedir-revision', usuarioId, {
      maximo: 3,
      minutos: 24 * 60,
    });
    await this.perfiles.pedirRevision(usuarioId);
  }

  @Get('perfil')
  perfil(@SesionActual() { usuarioId }: Sesion): Promise<PerfilEstudio> {
    return this.perfiles.paraEditar(usuarioId);
  }

  @Patch('perfil')
  editar(
    @Body({ schema: editarPerfilSchema }) cambios: EditarPerfil,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<PerfilEstudio> {
    return this.perfiles.editar(usuarioId, cambios);
  }

  @Post('perfil/fotos')
  agregarFoto(
    @Body({ schema: nuevaFotoPrensaSchema }) foto: NuevaFotoPrensa,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<KitPrensa> {
    return this.perfiles.agregarFoto(usuarioId, foto);
  }

  @Delete('perfil/fotos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  quitarFoto(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.perfiles.quitarFoto(usuarioId, id);
  }

  @Get('creadores')
  async buscar(
    @Query({ schema: buscarCreadorSchema }) { q }: BuscarCreador,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<CreadorEncontrado[]> {
    await this.limites.exigir('buscar-creador', usuarioId, {
      maximo: 120,
      minutos: 1,
    });
    return this.perfiles.buscar(q);
  }

  @Get('creadores/:slug')
  paraCreadores(
    @Param('slug') slug: string,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<PerfilParaCreadores> {
    return this.perfiles.paraCreadores(
      slugArtistaSchema.safeParse(slug).data ?? '',
      usuarioId,
    );
  }
}

@Module({
  imports: [CatalogoModule, InvitacionesModule],
  controllers: [CreadoresController],
  providers: [CreadoresService],
  exports: [CreadoresService],
})
export class CreadoresModule {}
