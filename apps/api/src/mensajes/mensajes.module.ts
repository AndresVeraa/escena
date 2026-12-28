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
} from '@nestjs/common';
import {
  ajustesMensajesSchema,
  cursorSchema,
  idSchema,
  nuevaConversacionSchema,
  responderSolicitudSchema,
  textoMensajeSchema,
  type AjustesMensajes,
  type Bandeja,
  type ConId,
  type Conversacion,
  type ConversacionCon,
  type Cursor,
  type NuevaConversacion,
  type ResponderSolicitud,
  type TextoMensaje,
} from '@escena/tipos';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { Roles, SesionActual, type Sesion } from '../comun/acceso/sesion.js';
import { SocialModule } from '../social/social.module.js';
import { MensajesService } from './mensajes.service.js';

/** Solo creadores (todos mayores de 18). Oyentes y menores reciben 403. */
@Roles('artista')
@Controller('estudio/mensajes')
export class MensajesController {
  constructor(private readonly mensajes: MensajesService) {}

  @Get()
  bandeja(@SesionActual() { usuarioId }: Sesion): Promise<Bandeja> {
    return this.mensajes.bandeja(usuarioId);
  }

  @Get('sin-leer')
  sinLeer(@SesionActual() { usuarioId }: Sesion): Promise<{ sinLeer: number }> {
    return this.mensajes.sinLeer(usuarioId);
  }

  @Patch('ajustes')
  @HttpCode(HttpStatus.NO_CONTENT)
  ajustar(
    @Body({ schema: ajustesMensajesSchema }) a: AjustesMensajes,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.mensajes.ajustar(usuarioId, a.recibirSolicitudes);
  }

  @Post()
  empezar(
    @Body({ schema: nuevaConversacionSchema }) datos: NuevaConversacion,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<{ id: string }> {
    return this.mensajes.empezar(usuarioId, datos);
  }

  /** Con el id del perfil. */
  @Get('con/:id')
  con(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<ConversacionCon> {
    return this.mensajes.con(usuarioId, id);
  }

  @Post('bloqueos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  bloquear(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.mensajes.bloquear(usuarioId, id);
  }

  @Delete('bloqueos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  desbloquear(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.mensajes.desbloquear(usuarioId, id);
  }

  @Get(':id')
  leer(
    @Param({ schema: idSchema }) { id }: ConId,
    @Query({ schema: cursorSchema }) { antes }: Cursor,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<Conversacion> {
    return this.mensajes.leer(usuarioId, id, antes);
  }

  @Post(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  escribir(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: textoMensajeSchema }) { texto }: TextoMensaje,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.mensajes.escribir(usuarioId, id, texto);
  }

  @Post(':id/respuesta')
  @HttpCode(HttpStatus.NO_CONTENT)
  decidir(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: responderSolicitudSchema }) { acepta }: ResponderSolicitud,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.mensajes.decidir(usuarioId, id, acepta);
  }
}

@Module({
  imports: [CatalogoModule, SocialModule],
  controllers: [MensajesController],
  providers: [MensajesService],
  exports: [MensajesService],
})
export class MensajesModule {}
