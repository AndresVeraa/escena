import { Controller, Get, Module, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { buscarSchema, type Buscar, type Resultados } from '@escena/tipos';
import { CatalogoModule } from '../catalogo/catalogo.module.js';
import { CatalogoService } from '../catalogo/catalogo.service.js';
import { ColeccionModule } from '../coleccion/coleccion.module.js';
import { ColeccionService } from '../coleccion/coleccion.service.js';
import type { Lector } from '../comun/acceso/lector.js';
import { LectorActual } from '../comun/acceso/sesion.js';
import { Limites, type Regla } from '../comun/limites/limites.js';
import { PublicaConLector } from '../comun/publica.decorator.js';

const LIMITE: Regla = { maximo: 120, minutos: 1 };

/** Junta lo que encuentra cada módulo en sus propias tablas. No guarda lo buscado. */
@Controller('buscar')
export class BusquedaController {
  constructor(
    private readonly catalogo: CatalogoService,
    private readonly coleccion: ColeccionService,
    private readonly limites: Limites,
  ) {}

  @PublicaConLector()
  @Get()
  async buscar(
    @Query({ schema: buscarSchema }) { q }: Buscar,
    @LectorActual() lector: Lector,
    @Req() peticion: Request,
  ): Promise<Resultados> {
    await this.limites.exigir(
      'buscar',
      lector.usuarioId ?? peticion.ip ?? 'desconocida',
      LIMITE,
    );
    const { artistas, canciones, hayExactos, parecidos } =
      await this.catalogo.buscar(q, lector);
    const { playlists, hayExactas } = await this.coleccion.buscarPublicas(
      q,
      lector,
    );
    const [mejor] = parecidos.sort((a, b) => b.parecido - a.parecido);
    return {
      artistas,
      canciones,
      playlists,
      sugerencia: hayExactos || hayExactas ? null : (mejor?.texto ?? null),
    };
  }
}

@Module({
  imports: [CatalogoModule, ColeccionModule],
  controllers: [BusquedaController],
})
export class BusquedaModule {}
