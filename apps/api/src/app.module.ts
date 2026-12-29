import {
  BadRequestException,
  Module,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AgendaModule } from './agenda/agenda.module.js';
import { BeatsModule } from './beats/beats.module.js';
import { ActividadModule, AnotarActividad } from './comun/actividad.js';
import { EventosModule } from './comun/eventos.js';
import { CreadoresModule } from './creadores/creadores.module.js';
import { EstadisticasModule } from './estadisticas/estadisticas.module.js';
import { MetricasModule } from './estadisticas/metricas.service.js';
import { FallasModule } from './fallas/fallas.module.js';
import { MediosModule } from './medios/medios.module.js';
import { MensajesModule } from './mensajes/mensajes.module.js';
import { ArchivosModule } from './archivos/archivos.module.js';
import { BusquedaModule } from './busqueda/busqueda.module.js';
import { ColeccionModule } from './coleccion/coleccion.module.js';
import { DatosPersonalesModule } from './comun/datos-personales.js';
import { ErroresModule } from './errores/errores.module.js';
import { ModeracionModule } from './moderacion/moderacion.module.js';
import { SocialModule } from './social/social.module.js';
import { CatalogoModule } from './catalogo/catalogo.module.js';
import { BaseDatosModule } from './base-datos/base-datos.module.js';
import { GuardiaAcceso } from './comun/acceso/guardia-acceso.js';
import { GuardiaOrigen } from './comun/acceso/guardia-origen.js';
import { LimitesModule } from './comun/limites/limites.js';
import { CorreosModule } from './correos/correos.module.js';
import { CuentasModule } from './cuentas/cuentas.module.js';
import { SemillaModule } from './semilla/semilla.module.js';
import { EntornoModule } from './config/entorno.module.js';
import { ListaEsperaModule } from './lista-espera/lista-espera.module.js';
import { SaludModule } from './salud/salud.module.js';

@Module({
  imports: [
    EntornoModule,
    ErroresModule,
    BaseDatosModule,
    ActividadModule,
    ArchivosModule,
    DatosPersonalesModule,
    LimitesModule,
    CorreosModule,
    SaludModule,
    ListaEsperaModule,
    EventosModule,
    MediosModule,
    MetricasModule,
    CatalogoModule,
    CuentasModule,
    CreadoresModule,
    SocialModule,
    BeatsModule,
    AgendaModule,
    MensajesModule,
    EstadisticasModule,
    ColeccionModule,
    BusquedaModule,
    ModeracionModule,
    FallasModule,
    SemillaModule,
  ],
  providers: [
    // Quien cambia algo tiene que venir de la web de Escena (CSRF).
    { provide: APP_GUARD, useClass: GuardiaOrigen },
    // Nada se permite por defecto: sin sesión solo pasan las rutas con @Publica().
    { provide: APP_GUARD, useClass: GuardiaAcceso },
    { provide: APP_INTERCEPTOR, useClass: AnotarActividad },
    // Toda entrada se valida con el esquema zod que declara la ruta.
    // El error es genérico: no se devuelve lo que mandó el cliente.
    {
      provide: APP_PIPE,
      useValue: new StandardSchemaValidationPipe({
        exceptionFactory: () =>
          new BadRequestException('Revisa los datos del formulario.'),
      }),
    },
  ],
})
export class AppModule {}
