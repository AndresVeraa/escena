import {
  Controller,
  Get,
  Header,
  Inject,
  NotFoundException,
  Param,
} from '@nestjs/common';
import { slugArtistaSchema, type ArtistaPublico } from '@escena/tipos';
import { Publica } from '../comun/publica.decorator.js';
import {
  REPOSITORIO_CATALOGO,
  type RepositorioCatalogo,
} from './repositorio.js';

@Controller('artistas')
export class CatalogoController {
  constructor(
    @Inject(REPOSITORIO_CATALOGO)
    private readonly catalogo: RepositorioCatalogo,
  ) {}

  /** Ruta pública declarada (docs/seguridad.md): el perfil público de un artista. */
  @Publica()
  @Get(':slug')
  @Header('Cache-Control', 'public, max-age=60')
  async perfil(@Param('slug') slugRecibido: string): Promise<ArtistaPublico> {
    // Un nombre con formato inválido o reservado responde igual que uno que no existe.
    const slug = slugArtistaSchema.safeParse(slugRecibido);
    const artista = slug.success
      ? await this.catalogo.buscarArtistaPorSlug(slug.data)
      : null;
    if (!artista) throw new NotFoundException('No encontramos este artista.');
    return artista;
  }
}
