import {
  Inject,
  Module,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { AgendaModule } from '../agenda/agenda.module.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { BeatsModule } from '../beats/beats.module.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { ColeccionModule } from '../coleccion/coleccion.module.js';
import { Actividad, cuandoToca, RONDA_MS } from '../comun/actividad.js';
import { DatosPersonales } from '../comun/datos-personales.js';
import { TareaPeriodica } from '../comun/tarea-periodica.js';
import { CreadoresModule } from '../creadores/creadores.module.js';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';
import { FallasModule } from '../fallas/fallas.module.js';
import { InvitacionesModule } from '../invitaciones/invitaciones.module.js';
import { MensajesModule } from '../mensajes/mensajes.module.js';
import { SocialModule } from '../social/social.module.js';
import { ApelacionesService } from './apelaciones.service.js';
import { CasosService } from './casos.service.js';
import { ContenidoService } from './contenido.service.js';
import { EfectosService } from './efectos.service.js';
import {
  ModeracionController,
  ReportesController,
} from './moderacion.controller.js';
import { RegistroService } from './registro.service.js';
import { medidas, reportes } from './tablas.js';
import { VerificacionesService } from './verificaciones.service.js';
import { Visor } from './visor.js';

const MINUTO = 60_000;

@Module({
  imports: [
    CatalogoModule,
    ColeccionModule,
    SocialModule,
    BeatsModule,
    MensajesModule,
    AgendaModule,
    CreadoresModule,
    FallasModule,
    InvitacionesModule,
  ],
  controllers: [ReportesController, ModeracionController],
  providers: [
    ApelacionesService,
    CasosService,
    ContenidoService,
    EfectosService,
    RegistroService,
    VerificacionesService,
    Visor,
  ],
})
export class ModeracionModule
  implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy
{
  private readonly tareas: TareaPeriodica[];

  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(REPORTE_ERRORES) reporte: ReporteErrores,
    casos: CasosService,
    actividad: Actividad,
    private readonly datos: DatosPersonales,
  ) {
    this.tareas = [
      new TareaPeriodica(
        'suspensiones',
        MINUTO,
        cuandoToca(actividad, () => casos.levantarVencidas()),
        reporte,
      ),
      new TareaPeriodica(
        'casos-viejos',
        RONDA_MS,
        () => casos.borrarViejos(),
        reporte,
      ),
    ];
  }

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
      medidasQueRecibiste: await this.db
        .select({
          tipo: medidas.tipo,
          motivo: medidas.motivo,
          explicacion: medidas.explicacion,
          sobre: medidas.sobre,
          fecha: medidas.fecha,
          hasta: medidas.hasta,
          estado: medidas.estado,
          tuApelacion: medidas.apelacion,
          respuesta: medidas.respuesta,
        })
        .from(medidas)
        .where(eq(medidas.usuarioId, usuarioId)),
    }));
  }

  onApplicationBootstrap(): void {
    for (const t of this.tareas) t.arrancar();
  }

  async onModuleDestroy(): Promise<void> {
    for (const t of this.tareas) await t.parar();
  }
}
