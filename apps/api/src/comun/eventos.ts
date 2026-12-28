import { Global, Inject, Injectable, Module } from '@nestjs/common';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';

/** Lo que un módulo le cuenta a los demás. Solo ids y datos públicos. */
export type EventosDeEscena = {
  'lanzamiento.publicado': {
    artistaId: string;
    cancionId: string;
    titulo: string;
  };
  'fecha.publicada': { artistaId: string; lugar: string };
  /** `usuarioId`: a quién se le avisa. `artistaId`: quién lo hizo. */
  'credito.pedido': { usuarioId: string; artistaId: string; detalle: string };
  'credito.confirmado': {
    usuarioId: string;
    artistaId: string;
    detalle: string;
  };
  'fecha.pedida': { usuarioId: string; autorId: string; detalle: string };
  'creador.verificado': { usuarioId: string; artistaId: string };
};
type Nombre = keyof EventosDeEscena;
type Oyente<N extends Nombre> = (dato: EventosDeEscena[N]) => Promise<void>;

/**
 * Avisos entre módulos, dentro del mismo proceso. Se emiten después de guardar: si un
 * oyente falla, lo hecho queda hecho y el error se reporta.
 */
@Injectable()
export class Eventos {
  private readonly oyentes = new Map<Nombre, Oyente<never>[]>();

  constructor(
    @Inject(REPORTE_ERRORES) private readonly reporte: ReporteErrores,
  ) {}

  al<N extends Nombre>(nombre: N, oyente: Oyente<N>): void {
    this.oyentes.set(nombre, [...(this.oyentes.get(nombre) ?? []), oyente]);
  }

  async emitir<N extends Nombre>(
    nombre: N,
    dato: EventosDeEscena[N],
  ): Promise<void> {
    for (const oyente of (this.oyentes.get(nombre) ?? []) as Oyente<N>[])
      try {
        await oyente(dato);
      } catch (e) {
        this.reporte.capturar(e, { metodo: 'TAREA', ruta: nombre });
      }
  }
}

@Global()
@Module({ providers: [Eventos], exports: [Eventos] })
export class EventosModule {}
