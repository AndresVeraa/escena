import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  filtrosExplorarSchema,
  idSchema,
  slugArtistaSchema,
  type ArtistaPublico,
  type AudioFresco,
  type ConId,
  type Explorar,
  type FiltrosExplorar,
  type PaginaCancion,
} from '@escena/tipos';
import type { Lector } from '../comun/acceso/lector.js';
import { LectorActual } from '../comun/acceso/sesion.js';
import { PublicaConLector } from '../comun/publica.decorator.js';
import { CatalogoService } from './catalogo.service.js';

const SLUG_CANCION = /^[a-z0-9-]{1,80}$/;

/**
 * Rutas públicas declaradas (docs/seguridad.md). Miran la sesión, si la hay, porque el
 * contenido explícito se entrega solo a cuentas de adultos que lo activaron.
 */
@Controller()
export class CatalogoController {
  constructor(private readonly catalogo: CatalogoService) {}

  @PublicaConLector()
  @Get('artistas/:slug')
  async perfil(
    @Param('slug') slugRecibido: string,
    @LectorActual() lector: Lector,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<ArtistaPublico> {
    // Un nombre con formato inválido o reservado responde igual que uno que no existe.
    const slug = slugArtistaSchema.safeParse(slugRecibido);
    const artista = slug.success
      ? await this.catalogo.buscarArtistaPorSlug(slug.data, lector)
      : null;
    if (!artista) throw new NotFoundException('No encontramos este artista.');
    guardarSiEsVisitante(respuesta);
    return artista;
  }

  @PublicaConLector()
  @Get('artistas/:slug/canciones/:cancion')
  async cancion(
    @Param('slug') slugRecibido: string,
    @Param('cancion') cancion: string,
    @LectorActual() lector: Lector,
  ): Promise<PaginaCancion> {
    const slug = slugArtistaSchema.safeParse(slugRecibido);
    const pagina =
      slug.success && SLUG_CANCION.test(cancion)
        ? await this.catalogo.paginaCancion(slug.data, cancion, lector)
        : null;
    if (!pagina) throw new NotFoundException('No encontramos esta canción.');
    return pagina;
  }

  @PublicaConLector()
  @Get('canciones/:id/audio')
  async audio(
    @Param({ schema: idSchema }) { id }: ConId,
    @LectorActual() lector: Lector,
  ): Promise<AudioFresco> {
    const audio = await this.catalogo.audioFresco(id, lector);
    if (!audio) throw new NotFoundException('No encontramos esta canción.');
    return audio;
  }

  @PublicaConLector()
  @Get('explorar')
  explorar(
    @Query({ schema: filtrosExplorarSchema }) filtros: FiltrosExplorar,
    @LectorActual() lector: Lector,
  ): Promise<Explorar> {
    return this.catalogo.explorar(filtros, lector);
  }
}

/** Solo la versión sin sesión, igual para todo el mundo, puede quedar en cachés. */
function guardarSiEsVisitante(respuesta: Response): void {
  respuesta.setHeader('Vary', 'Cookie, Origin');
  if (!respuesta.req.headers.cookie)
    respuesta.setHeader('Cache-Control', 'public, max-age=60');
}
