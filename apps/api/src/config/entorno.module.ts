import { Global, Module } from '@nestjs/common';
import { ENTORNO, leerEntorno } from './entorno.js';

/** Entrega el entorno validado a cualquier módulo que lo pida con @Inject(ENTORNO). */
@Global()
@Module({
  providers: [{ provide: ENTORNO, useFactory: () => leerEntorno() }],
  exports: [ENTORNO],
})
export class EntornoModule {}
