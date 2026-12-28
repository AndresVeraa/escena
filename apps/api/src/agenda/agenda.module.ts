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
} from '@nestjs/common';
import {
  editarFechaSchema,
  idSchema,
  nuevaFechaSchema,
  nuevaSolicitudFechaSchema,
  responderSolicitudSchema,
  type Agenda,
  type ConId,
  type EditarFecha,
  type FechaAgenda,
  type NuevaFecha,
  type NuevaSolicitudFecha,
  type ResponderSolicitud,
} from '@escena/tipos';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { FechasService } from '../catalogo/fechas.service.js';
import { Roles, SesionActual, type Sesion } from '../comun/acceso/sesion.js';
import { AgendaService } from './agenda.service.js';

@Controller()
export class AgendaController {
  constructor(
    private readonly agenda: AgendaService,
    private readonly fechas: FechasService,
  ) {}

  /** Con sesión, de oyente o de creador. */
  @Post('solicitudes-fecha')
  @HttpCode(HttpStatus.NO_CONTENT)
  pedir(
    @Body({ schema: nuevaSolicitudFechaSchema }) datos: NuevaSolicitudFecha,
    @SesionActual() sesion: Sesion,
  ): Promise<void> {
    return this.agenda.pedir(sesion, datos);
  }

  @Roles('artista')
  @Get('estudio/agenda')
  ver(@SesionActual() { usuarioId }: Sesion): Promise<Agenda> {
    return this.agenda.agenda(usuarioId);
  }

  @Roles('artista')
  @Post('estudio/agenda/solicitudes/:id/respuesta')
  @HttpCode(HttpStatus.OK)
  responder(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: responderSolicitudSchema }) { acepta }: ResponderSolicitud,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<Agenda> {
    return this.agenda.responder(usuarioId, id, acepta);
  }

  @Roles('artista')
  @Post('estudio/agenda/fechas')
  crear(
    @Body({ schema: nuevaFechaSchema }) datos: NuevaFecha,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<FechaAgenda> {
    return this.fechas.crear(usuarioId, datos);
  }

  @Roles('artista')
  @Patch('estudio/agenda/fechas/:id')
  editar(
    @Param({ schema: idSchema }) { id }: ConId,
    @Body({ schema: editarFechaSchema }) cambios: EditarFecha,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<FechaAgenda> {
    return this.fechas.editar(usuarioId, id, cambios);
  }

  @Roles('artista')
  @Delete('estudio/agenda/fechas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  borrar(
    @Param({ schema: idSchema }) { id }: ConId,
    @SesionActual() { usuarioId }: Sesion,
  ): Promise<void> {
    return this.fechas.borrar(usuarioId, id);
  }
}

@Module({
  imports: [CatalogoModule],
  controllers: [AgendaController],
  providers: [AgendaService],
  exports: [AgendaService],
})
export class AgendaModule {}
