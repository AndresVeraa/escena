import { Module } from '@nestjs/common';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { soloDesarrollo } from '../comun/solo-desarrollo.js';
import { CatalogoController } from './catalogo.controller.js';
import { ARTISTAS_DE_EJEMPLO } from './datos-ejemplo.js';
import { REPOSITORIO_CATALOGO } from './repositorio.js';
import { RepositorioCatalogoEnMemoria } from './repositorio-en-memoria.js';

@Module({
  controllers: [CatalogoController],
  providers: [
    {
      provide: REPOSITORIO_CATALOGO,
      inject: [ENTORNO],
      useFactory: (entorno: Entorno) =>
        soloDesarrollo(
          entorno,
          'El catálogo de artistas',
          () => new RepositorioCatalogoEnMemoria(ARTISTAS_DE_EJEMPLO),
        ),
    },
  ],
})
export class CatalogoModule {}
