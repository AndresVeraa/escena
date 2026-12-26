import {
  Catch,
  Global,
  HttpException,
  Inject,
  Module,
  type ArgumentsHost,
} from '@nestjs/common';
import { APP_FILTER, BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ENTORNO } from '../config/entorno.js';
import {
  crearReporte,
  REPORTE_ERRORES,
  type ReporteErrores,
} from './reporte.js';

/** Los errores de Express (cuerpo muy grande, JSON mal escrito) traen su estado. */
const estadoDe = (error: unknown): number =>
  error instanceof HttpException
    ? error.getStatus()
    : ((error as { status?: number } | null)?.status ?? 500);

/**
 * Los errores esperados (4xx) siguen igual. Los demás se registran sin datos
 * personales y la persona recibe un mensaje genérico.
 */
@Catch()
export class FiltroErrores extends BaseExceptionFilter {
  constructor(
    adaptador: HttpAdapterHost,
    @Inject(REPORTE_ERRORES) private readonly reporte: ReporteErrores,
  ) {
    super(adaptador.httpAdapter);
  }

  override catch(error: unknown, host: ArgumentsHost): void {
    if (estadoDe(error) < 500) return super.catch(error, host);
    const http = host.switchToHttp();
    const peticion = http.getRequest<Request>();
    const respuesta = http.getResponse<Response>();
    this.reporte.capturar(error, {
      metodo: peticion.method,
      ruta: String(
        (peticion.route as { path?: string } | undefined)?.path ??
          'desconocida',
      ),
    });
    if (respuesta.headersSent) return void respuesta.end();
    respuesta
      .status(500)
      .json({ statusCode: 500, message: 'Algo salió mal de nuestro lado.' });
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REPORTE_ERRORES,
      inject: [ENTORNO],
      useFactory: crearReporte,
    },
    { provide: APP_FILTER, useClass: FiltroErrores },
  ],
  exports: [REPORTE_ERRORES],
})
export class ErroresModule {}
