import {
  Global,
  Inject,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import {
  abrirBase,
  BASE_DATOS,
  CONEXION,
  type Conexion,
} from './base-datos.js';

/** Una sola conexión para toda la API. Cada módulo usa solo sus propias tablas. */
@Global()
@Module({
  providers: [
    {
      provide: CONEXION,
      inject: [ENTORNO],
      useFactory: (entorno: Entorno) => abrirBase(entorno),
    },
    {
      provide: BASE_DATOS,
      inject: [CONEXION],
      useFactory: (conexion: Conexion) => conexion.db,
    },
  ],
  exports: [BASE_DATOS],
})
export class BaseDatosModule implements OnApplicationShutdown {
  constructor(@Inject(CONEXION) private readonly conexion: Conexion) {}

  async onApplicationShutdown(): Promise<void> {
    await this.conexion.cerrar();
  }
}
