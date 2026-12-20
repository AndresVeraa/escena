import {
  BadRequestException,
  Module,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { CatalogoModule } from './catalogo/catalogo.module.js';
import { GuardiaRutasPublicas } from './comun/guardia-rutas-publicas.js';
import { EntornoModule } from './config/entorno.module.js';
import { ListaEsperaModule } from './lista-espera/lista-espera.module.js';
import { SaludModule } from './salud/salud.module.js';

@Module({
  imports: [EntornoModule, SaludModule, ListaEsperaModule, CatalogoModule],
  providers: [
    // Nada se permite por defecto: solo las rutas marcadas con @Publica().
    { provide: APP_GUARD, useClass: GuardiaRutasPublicas },
    // Toda entrada se valida con el esquema zod que declara la ruta.
    // El error es genérico: no se devuelve lo que mandó el cliente.
    {
      provide: APP_PIPE,
      useValue: new StandardSchemaValidationPipe({
        exceptionFactory: () =>
          new BadRequestException('Revisa los datos del formulario.'),
      }),
    },
  ],
})
export class AppModule {}
