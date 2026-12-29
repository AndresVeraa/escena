import { Global, Module } from '@nestjs/common';
import { TERMINOS } from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { LECTOR_SESION } from '../comun/acceso/sesion.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { SECRETO } from '../config/secreto.js';
import { CORREOS, type EnviadorCorreos } from '../correos/correos.js';
import { textosCorreos, type TextosCorreos } from '../correos/textos.js';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';
import { InvitacionesModule } from '../invitaciones/invitaciones.module.js';
import { AcudientesController } from './acudientes.controller.js';
import { AcudientesService } from './acudientes.service.js';
import { AUTENTICACION, crearAutenticacion } from './autenticacion.js';
import { CuentasController } from './cuentas.controller.js';
import { CuentasService, TERMINOS_VIGENTES } from './cuentas.service.js';
import { DosPasosService } from './dos-pasos.service.js';
import { EquipoService } from './equipo.service.js';
import { DirectorioService } from './directorio.service.js';
import { LectorSesionBetterAuth } from './lector-sesion.js';
import { LimpiezaService } from './limpieza.service.js';
import { TEXTOS_CORREOS } from './textos-correos.js';

@Global() // La guardia de toda la API necesita leer la sesión.
@Module({
  imports: [CatalogoModule, InvitacionesModule],
  controllers: [CuentasController, AcudientesController],
  providers: [
    CuentasService,
    DirectorioService,
    AcudientesService,
    DosPasosService,
    EquipoService,
    LimpiezaService,
    { provide: TERMINOS_VIGENTES, useValue: TERMINOS },
    {
      provide: TEXTOS_CORREOS,
      inject: [ENTORNO],
      useFactory: (entorno: Entorno) =>
        textosCorreos(new URL(entorno.WEB_ORIGIN).origin),
    },
    {
      provide: AUTENTICACION,
      inject: [
        BASE_DATOS,
        ENTORNO,
        SECRETO,
        CORREOS,
        TEXTOS_CORREOS,
        REPORTE_ERRORES,
      ],
      useFactory: (
        db: BaseDatos,
        entorno: Entorno,
        secreto: string,
        correos: EnviadorCorreos,
        textos: TextosCorreos,
        reporte: ReporteErrores,
      ) =>
        crearAutenticacion({ db, entorno, secreto, correos, textos, reporte }),
    },
    { provide: LECTOR_SESION, useClass: LectorSesionBetterAuth },
  ],
  exports: [
    LECTOR_SESION,
    DirectorioService,
    CuentasService,
    EquipoService,
    TEXTOS_CORREOS,
  ],
})
export class CuentasModule {}
