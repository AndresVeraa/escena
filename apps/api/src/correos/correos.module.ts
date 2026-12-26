import {
  Controller,
  Get,
  Global,
  Inject,
  Module,
  NotFoundException,
} from '@nestjs/common';
import type { CorreoDesarrollo } from '@escena/tipos';
import { Publica } from '../comun/publica.decorator.js';
import { soloDesarrollo } from '../comun/solo-desarrollo.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { SECRETO } from '../config/secreto.js';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';
import { BandejaDesarrollo } from './bandeja-desarrollo.js';
import { ColaCorreos } from './cola.js';
import { CORREOS } from './correos.js';
import { CorreosResend } from './resend.js';

@Controller('dev/correos')
export class BandejaController {
  constructor(
    @Inject(ENTORNO) private readonly entorno: Entorno,
    @Inject(CORREOS)
    private readonly bandeja: BandejaDesarrollo | ColaCorreos,
  ) {}

  /** Pública SOLO en desarrollo: los correos llevan enlaces privados. */
  @Publica()
  @Get()
  async listar(): Promise<CorreoDesarrollo[]> {
    if (
      this.entorno.NODE_ENV === 'production' ||
      !(this.bandeja instanceof BandejaDesarrollo)
    )
      throw new NotFoundException();
    return this.bandeja.listar();
  }
}

@Global()
@Module({
  controllers: [BandejaController],
  providers: [
    {
      provide: CORREOS,
      inject: [ENTORNO, BASE_DATOS, SECRETO, REPORTE_ERRORES],
      useFactory: (
        entorno: Entorno,
        db: BaseDatos,
        secreto: string,
        reporte: ReporteErrores,
      ) =>
        entorno.RESEND_CLAVE && entorno.CORREO_REMITENTE
          ? new ColaCorreos(
              db,
              secreto,
              new CorreosResend(entorno.RESEND_CLAVE, entorno.CORREO_REMITENTE),
              reporte,
            )
          : soloDesarrollo(
              entorno,
              'La bandeja de correos',
              () => new BandejaDesarrollo(db),
            ),
    },
  ],
  exports: [CORREOS],
})
export class CorreosModule {}
