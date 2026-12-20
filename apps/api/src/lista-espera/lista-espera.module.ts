import { Module } from '@nestjs/common';
import { ENTORNO, type Entorno } from '../config/entorno.js';
import { LIMITADOR_LISTA_ESPERA } from '../comun/limitador/limitador.js';
import { LimitadorEnMemoria } from '../comun/limitador/limitador-en-memoria.js';
import { ListaEsperaController } from './lista-espera.controller.js';
import { ListaEsperaService } from './lista-espera.service.js';
import { REPOSITORIO_LISTA_ESPERA } from './repositorio.js';
import { RepositorioListaEsperaEnMemoria } from './repositorio-en-memoria.js';

/**
 * Las versiones en memoria NO sirven en producción (docs/decisiones.md: la página no se
 * publica hasta que el límite viva en Redis o Postgres). Si alguien intenta arrancar así
 * en producción, la API se niega.
 */
function soloDesarrollo<T>(entorno: Entorno, que: string, crear: () => T): T {
  if (entorno.NODE_ENV === 'production') {
    throw new Error(
      `La lista de espera usa ${que} en memoria. No se puede publicar así: conéctalo a Redis o Postgres.`,
    );
  }
  return crear();
}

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
          'el límite por IP',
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
          'el almacenamiento',
          () => new RepositorioListaEsperaEnMemoria(),
        ),
    },
  ],
})
export class ListaEsperaModule {}
