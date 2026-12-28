import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Module,
  NotFoundException,
  Post,
  type OnModuleInit,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { nuevoReporteSchema, type NuevoReporte } from '@escena/tipos';
import { AgendaModule } from '../agenda/agenda.module.js';
import { AgendaService } from '../agenda/agenda.service.js';
import { BeatsModule } from '../beats/beats.module.js';
import { BeatsService } from '../beats/beats.service.js';
import { MensajesModule } from '../mensajes/mensajes.module.js';
import { MensajesService } from '../mensajes/mensajes.service.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import { ColeccionModule } from '../coleccion/coleccion.module.js';
import { ColeccionService } from '../coleccion/coleccion.service.js';
import type { Lector } from '../comun/acceso/lector.js';
import { LectorActual } from '../comun/acceso/sesion.js';
import { DatosPersonales } from '../comun/datos-personales.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { ComentariosService } from '../social/comentarios.service.js';
import { PublicacionesService } from '../social/publicaciones.service.js';
import { SocialModule } from '../social/social.module.js';
import { reportes } from './tablas.js';

const LIMITE: Regla = { maximo: 20, minutos: 60 };

@Controller('reportes')
export class ReportesController {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly catalogo: CatalogoService,
    private readonly coleccion: ColeccionService,
    private readonly publicaciones: PublicacionesService,
    private readonly comentarios: ComentariosService,
    private readonly limites: Limites,
    private readonly beats: BeatsService,
    private readonly mensajes: MensajesService,
    private readonly agenda: AgendaService,
  ) {}

  /** No hay forma de leer los reportes todavía: eso es del panel de moderación. */
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async reportar(
    @Body({ schema: nuevoReporteSchema }) datos: NuevoReporte,
    @LectorActual() lector: Lector,
  ): Promise<void> {
    await this.limites.exigir('reportar', lector.usuarioId!, LIMITE);
    const { tipo, id, motivo, detalle } = datos;
    const copia = await this.copiaPrivada(datos, lector.usuarioId!);
    if (!copia && !(await this.existe(datos, lector)))
      throw new NotFoundException('Esto ya no está disponible.');
    await this.db
      .insert(reportes)
      .values({
        usuarioId: lector.usuarioId,
        tipo,
        objetoId: id,
        motivo,
        detalle,
        copia,
      })
      .onConflictDoNothing();
  }

  /** Solo de lo que quien reporta puede ver: su conversación o la solicitud que recibió. */
  private async copiaPrivada({ tipo, id }: NuevoReporte, usuarioId: string) {
    if (tipo === 'conversacion')
      return this.mensajes.copiaParaReporte(id, usuarioId);
    if (tipo === 'solicitud-fecha') {
      const texto = await this.agenda.recibio(id, usuarioId);
      return texto === null ? null : [{ texto }];
    }
    return null;
  }

  private async existe(
    { tipo, id }: NuevoReporte,
    lector: Lector,
  ): Promise<boolean> {
    switch (tipo) {
      case 'artista':
        return (await this.catalogo.resumenes([id])).has(id);
      case 'cancion':
        return (
          (await this.catalogo.cancionesConContexto([id], lector)).length > 0
        );
      case 'playlist':
        return this.coleccion.existePublica(id);
      case 'publicacion':
        return this.publicaciones.existe(id, lector);
      case 'comentario':
        return this.comentarios.existe(id, lector);
      case 'beat':
        // El catálogo de beats solo lo ven los creadores.
        return (
          (await this.catalogo.artistaDeUsuario(lector.usuarioId!)) !== null &&
          (await this.beats.existePublico(id))
        );
      default:
        return false;
    }
  }
}

@Module({
  imports: [
    CatalogoModule,
    ColeccionModule,
    SocialModule,
    BeatsModule,
    MensajesModule,
    AgendaModule,
  ],
  controllers: [ReportesController],
})
export class ModeracionModule implements OnModuleInit {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly datos: DatosPersonales,
  ) {}

  onModuleInit(): void {
    this.datos.agregar(async (usuarioId) => ({
      reportesQueHiciste: await this.db
        .select({
          tipo: reportes.tipo,
          motivo: reportes.motivo,
          detalle: reportes.detalle,
          fecha: reportes.fecha,
        })
        .from(reportes)
        .where(eq(reportes.usuarioId, usuarioId)),
    }));
  }
}
