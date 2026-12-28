import type { ReporteErrores } from '../errores/reporte.js';

/** Repite una tarea sin que dos vueltas se crucen, y espera a que termine al apagar. */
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
    this.reloj = setInterval(() => this.correr(), this.cadaMs);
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
    clearInterval(this.reloj);
    await this.enCurso;
  }
}
