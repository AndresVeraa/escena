import { Module } from '@nestjs/common';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { soloDesarrollo } from '../comun/solo-desarrollo.js';
import { LIMITADOR_LISTA_ESPERA } from '../comun/limitador/limitador.js';
import { LimitadorEnMemoria } from '../comun/limitador/limitador-en-memoria.js';
import { ListaEsperaController } from './lista-espera.controller.js';
import { ListaEsperaService } from './lista-espera.service.js';
import { REPOSITORIO_LISTA_ESPERA } from './repositorio.js';
import { RepositorioListaEsperaEnMemoria } from './repositorio-en-memoria.js';

@Module({
  controllers: [ListaEsperaController],
  providers: [
    ListaEsperaService,
    {
      provide: LIMITADOR_LISTA_ESPERA,
      inject: [ENTORNO],
      useFactory: (entorno: Entorno) =>
        soloDesarrollo(
          entorno,
          'El límite por IP de la lista de espera',
          () =>
            new LimitadorEnMemoria(
              entorno.LISTA_ESPERA_MAX_POR_IP,
              entorno.LISTA_ESPERA_VENTANA_MINUTOS * 60_000,
            ),
        ),
    },
    {
      provide: REPOSITORIO_LISTA_ESPERA,
      inject: [ENTORNO],
      useFactory: (entorno: Entorno) =>
        soloDesarrollo(
          entorno,
          'El almacenamiento de la lista de espera',
          () => new RepositorioListaEsperaEnMemoria(),
        ),
    },
  ],
})
export class ListaEsperaModule {}
