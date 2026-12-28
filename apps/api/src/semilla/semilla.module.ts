import {
  Inject,
  Logger,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ALMACEN, type Almacen } from '../archivos/almacen.js';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { semillaPermitida } from './permitida.js';
import { faltanEjemplos, sembrar, sembrarReportes } from './semilla.js';

/** En desarrollo, la primera vez que arranca la API ya hay artistas que ver. */
@Module({})
export class SemillaModule implements OnApplicationBootstrap {
  constructor(
    @Inject(ENTORNO) private readonly entorno: Entorno,
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(ALMACEN) private readonly almacen: Almacen,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!semillaPermitida(this.entorno)) return;
    if (!(await faltanEjemplos(this.db))) return;
    await sembrar(this.db, this.almacen);
    await sembrarReportes(this.db);
    new Logger('Semilla').log('Se agregaron los datos de ejemplo.');
  }
}
