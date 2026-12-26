import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { lte } from 'drizzle-orm';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { Limites } from '../comun/limites/limites.js';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';
import { CuentasService } from './cuentas.service.js';
import { sesiones, usuarios, verificaciones } from './tablas.js';

const CADA_HORA = 60 * 60 * 1000;

/** Al arrancar y cada hora: borra lo que ya venció, incluidas las cuentas sin permiso. */
@Injectable()
export class LimpiezaService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly registro = new Logger('Limpieza');
  private reloj?: NodeJS.Timeout;
  private enCurso: Promise<void> = Promise.resolve();

  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly cuentas: CuentasService,
    private readonly limites: Limites,
    @Inject(REPORTE_ERRORES) private readonly reporte: ReporteErrores,
  ) {}

  onApplicationBootstrap(): void {
    const correr = () => {
      this.enCurso = this.limpiar().catch((e: unknown) => {
        this.reporte.capturar(e, { metodo: 'TAREA', ruta: 'limpieza' });
      });
    };
    correr();
    this.reloj = setInterval(correr, CADA_HORA);
    this.reloj.unref();
  }

  /** Antes de que se cierre la base (eso pasa en onApplicationShutdown). */
  async onModuleDestroy(): Promise<void> {
    clearInterval(this.reloj);
    await this.enCurso;
  }

  async limpiar(ahora = new Date()): Promise<void> {
    const vencidas = await this.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(lte(usuarios.borrarEn, ahora));
    for (const { id } of vencidas) await this.cuentas.borrarCuenta(id);
    if (vencidas.length > 0)
      this.registro.log(`Cuentas sin permiso borradas: ${vencidas.length}`);
    await this.db.delete(sesiones).where(lte(sesiones.expiresAt, ahora));
    await this.db
      .delete(verificaciones)
      .where(lte(verificaciones.expiresAt, ahora));
    await this.limites.borrarVencidos(ahora);
  }
}
