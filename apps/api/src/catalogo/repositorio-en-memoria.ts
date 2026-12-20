import type { ArtistaPublico } from '@escena/tipos';
import type { RepositorioCatalogo } from './repositorio.js';

/** Catálogo en memoria con datos de ejemplo. Solo para desarrollo, hasta tener Neon. */
export class RepositorioCatalogoEnMemoria implements RepositorioCatalogo {
  private readonly porSlug: Map<string, ArtistaPublico>;

  constructor(artistas: readonly ArtistaPublico[]) {
    this.porSlug = new Map(artistas.map((a) => [a.slug, a]));
  }

  buscarArtistaPorSlug(slug: string): Promise<ArtistaPublico | null> {
    return Promise.resolve(this.porSlug.get(slug) ?? null);
  }
}
