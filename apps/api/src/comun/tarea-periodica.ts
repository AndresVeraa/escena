import type { ReporteErrores } from '../errores/reporte.js';
import { siguiente } from './actividad.js';

/**
 * Repite una tarea sin que dos vueltas se crucen, y espera a que termine al apagar. Las
 * vueltas caen en horas redondas: las de seis horas, a las 0, 6, 12 y 18 (hora UTC).
 */
export class TareaPeriodica {
  private reloj?: NodeJS.Timeout;
  private enCurso?: Promise<void>;

  constructor(
    private readonly nombre: string,
    private readonly cadaMs: number,
    private readonly tarea: () => Promise<void>,
    private readonly reporte: ReporteErrores,
  ) {}

  arrancar(): void {
    this.correr();
    this.programar();
  }

  private programar(): void {
    // Los relojes de Node pueden adelantarse un poco: con el margen no corre dos veces.
    const falta = siguiente(this.cadaMs) - Date.now() + 100;
    this.reloj = setTimeout(() => {
      this.correr();
      this.programar();
    }, falta);
    this.reloj.unref();
  }

  private correr(): void {
    this.enCurso ??= this.tarea()
      .catch((e: unknown) =>
        this.reporte.capturar(e, { metodo: 'TAREA', ruta: this.nombre }),
      )
      .finally(() => {
        this.enCurso = undefined;
      });
  }

  /** En onModuleDestroy: antes de que se cierre la base. */
  async parar(): Promise<void> {
    clearTimeout(this.reloj);
    await this.enCurso;
  }
}
