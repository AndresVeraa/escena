import { Global, Module } from '@nestjs/common';
import { ENTORNO, leerEntorno, type Entorno } from './entorno.js';
import { obtenerSecreto, SECRETO } from './secreto.js';

/** Entrega el entorno validado a cualquier módulo que lo pida con @Inject(ENTORNO). */
@Global()
@Module({
  providers: [
    { provide: ENTORNO, useFactory: () => leerEntorno() },
    {
      provide: SECRETO,
      inject: [ENTORNO],
      useFactory: (entorno: Entorno) => obtenerSecreto(entorno),
    },
  ],
  exports: [ENTORNO, SECRETO],
})
export class EntornoModule {}
