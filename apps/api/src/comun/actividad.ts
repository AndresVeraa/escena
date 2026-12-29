import {
  Global,
  Injectable,
  Module,
  SetMetadata,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { tap, type Observable } from 'rxjs';

/**
 * La base gratuita se apaga a los 5 minutos sin uso, y encendida todo el mes no alcanza.
 * Por eso ninguna tarea le pregunta "¿hay algo?" a cada rato: solo mira cuando alguien
 * cambió algo o cuando llega la hora de lo que ya estaba programado.
 *
 * Lo de aquí es solo una pista en memoria. Si se pierde (reinicio, otra instancia), la
 * verdad sigue en la base y se revisa al arrancar y en cada ronda.
 */
@Injectable()
export class Actividad {
  private n = 0;
  get cambios(): number {
    return this.n;
  }
  marcar(): void {
    this.n += 1;
  }
}

/** Cada cuánto se revisa todo aunque nadie haya usado Escena. */
export const RONDA_MS = 6 * 60 * 60_000;
/** Todas las tareas coinciden a la misma hora: la base despierta una vez, no varias. */
export const siguiente = (cadaMs: number, ahora = Date.now()): number =>
  (Math.floor(ahora / cadaMs) + 1) * cadaMs;

/** Recuerda si vale la pena mirar la base. */
export class Vigia {
  private visto = -1;
  private hora = 0;
  constructor(private readonly actividad: Actividad) {}

  toca(ahora = Date.now()): boolean {
    return this.actividad.cambios !== this.visto || ahora >= this.hora;
  }

  /**
   * Mira la base. `mirar` devuelve cuándo hay algo programado (o null). Si falla, o si
   * alguien cambió algo mientras tanto, se vuelve a mirar.
   */
  async mirar(mirar: () => Promise<Date | null>): Promise<void> {
    const antes = this.actividad.cambios;
    const cuando = await mirar();
    this.visto = antes;
    this.hora = Math.min(cuando?.getTime() ?? Infinity, siguiente(RONDA_MS));
  }
}

/** Para una TareaPeriodica: en cada vuelta decide si toca, sin preguntarle a la base. */
export function cuandoToca(
  actividad: Actividad,
  tarea: () => Promise<Date | null>,
): () => Promise<void> {
  const vigia = new Vigia(actividad);
  return async () => {
    if (vigia.toca()) await vigia.mirar(tarea);
  };
}

const CLAVE = 'noEsActividad';
/** Para peticiones que se repiten solas (el worker pidiendo trabajo). */
export const NoEsActividad = () => SetMetadata(CLAVE, true);

/** Anota cada petición que pudo cambiar algo, cuando ya terminó. */
@Injectable()
export class AnotarActividad implements NestInterceptor {
  constructor(
    private readonly actividad: Actividad,
    private readonly reflector: Reflector,
  ) {}

  intercept(contexto: ExecutionContext, siguiente: CallHandler) {
    const { method } = contexto.switchToHttp().getRequest<Request>();
    const ignorar =
      method === 'GET' ||
      method === 'HEAD' ||
      this.reflector.get<boolean>(CLAVE, contexto.getHandler());
    const respuesta = siguiente.handle() as Observable<unknown>;
    if (ignorar) return respuesta;
    // También si falló: pudo haber guardado una parte.
    const marcar = () => this.actividad.marcar();
    return respuesta.pipe(tap({ next: marcar, error: marcar }));
  }
}

@Global()
@Module({ providers: [Actividad], exports: [Actividad] })
export class ActividadModule {}
