import {
  Inject,
  Logger,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { estaVacia, sembrar } from './semilla.js';

/** En desarrollo, la primera vez que arranca la API ya hay un artista que ver. */
@Module({})
export class SemillaModule implements OnApplicationBootstrap {
  constructor(
    @Inject(ENTORNO) private readonly entorno: Entorno,
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.entorno.NODE_ENV !== 'development') return;
    if (!(await estaVacia(this.db))) return;
    await sembrar(this.db);
    new Logger('Semilla').log('Base nueva: se agregaron los datos de ejemplo.');
  }
}
