import { Logger } from '@nestjs/common';
import type { Entorno } from '../config/entorno.js';

/** Dónde pasó: el método y la ruta con sus parámetros sin llenar ("/playlists/:id"). En un trabajo de fondo, "TAREA" y su nombre. */
export type Lugar = { metodo: string; ruta: string };

export interface ReporteErrores {
  capturar(error: unknown, lugar: Lugar): void;
}
export const REPORTE_ERRORES = Symbol('REPORTE_ERRORES');

/**
 * Copia de un error sin su mensaje. Los mensajes de la base traen los valores de la
 * consulta (correos, textos): eso no puede llegar a los registros ni a Sentry.
 */
export function sinDatosPersonales(error: unknown): Error {
  const original = error instanceof Error ? error : new Error();
  let codigo: string | undefined;
  for (let e: unknown = error; e instanceof Error; e = e.cause)
    codigo = (e as Error & { code?: string }).code ?? codigo;
  const limpio = new Error(
    [original.name, codigo].filter(Boolean).join(' · ').slice(0, 100),
  );
  limpio.name = original.name;
  // Solo las líneas "at archivo:línea"; las primeras repiten el mensaje.
  const pila = (original.stack ?? '')
    .split('\n')
    .filter((l) => /^\s+at .+:\d+:\d+\)?$/.test(l));
  limpio.stack = [`${limpio.name}: ${limpio.message}`, ...pila].join('\n');
  return limpio;
}

export class ReporteEnRegistro implements ReporteErrores {
  private readonly registro = new Logger('Error');
  capturar(error: unknown, { metodo, ruta }: Lugar): void {
    const limpio = sinDatosPersonales(error);
    this.registro.error(`${metodo} ${ruta} · ${limpio.message}`, limpio.stack);
  }
}

type ClienteSentry = {
  captureException(error: Error, contexto: { tags: Lugar }): unknown;
};

/** Además del registro, avisa a Sentry. */
export class ReporteSentry extends ReporteEnRegistro {
  constructor(private readonly cliente: ClienteSentry) {
    super();
  }
  override capturar(error: unknown, lugar: Lugar): void {
    super.capturar(error, lugar);
    this.cliente.captureException(sinDatosPersonales(error), { tags: lugar });
  }
}

export async function crearReporte(
  entorno: Pick<Entorno, 'NODE_ENV' | 'SENTRY_DSN'>,
): Promise<ReporteErrores> {
  if (!entorno.SENTRY_DSN) return new ReporteEnRegistro();
  // Se carga solo si se usa: pesa y en desarrollo no hace falta.
  const Sentry = await import('@sentry/node');
  Sentry.init({
    dsn: entorno.SENTRY_DSN,
    environment: entorno.NODE_ENV,
    // Nada automático: ni peticiones, ni encabezados, ni consultas, ni nombre del equipo.
    defaultIntegrations: false,
    serverName: 'escena-api',
  });
  return new ReporteSentry(Sentry);
}
