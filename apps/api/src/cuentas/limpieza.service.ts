import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { lte } from 'drizzle-orm';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { RONDA_MS } from '../comun/actividad.js';
import { Limites } from '../comun/limites/limites.js';
import { TareaPeriodica } from '../comun/tarea-periodica.js';
import { REPORTE_ERRORES, type ReporteErrores } from '../errores/reporte.js';
import { CuentasService } from './cuentas.service.js';
import { sesiones, usuarios, verificaciones } from './tablas.js';

/** Al arrancar y cada seis horas: borra lo que ya venció, incluidas las cuentas sin permiso. */
@Injectable()
export class LimpiezaService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly registro = new Logger('Limpieza');
  private readonly tarea: TareaPeriodica;

  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    private readonly cuentas: CuentasService,
    private readonly limites: Limites,
    @Inject(REPORTE_ERRORES) reporte: ReporteErrores,
  ) {
    this.tarea = new TareaPeriodica(
      'limpieza',
      RONDA_MS,
      () => this.limpiar(),
      reporte,
    );
  }

  onApplicationBootstrap(): void {
    this.tarea.arrancar();
  }
  onModuleDestroy(): Promise<void> {
    return this.tarea.parar();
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
