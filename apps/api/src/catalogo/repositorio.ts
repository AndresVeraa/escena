import type { ArtistaPublico } from '@escena/tipos';

/** El módulo catálogo es dueño de los datos de artistas y canciones. */
export interface RepositorioCatalogo {
  /** Devuelve el perfil público, o null si no existe. El slug llega ya en minúsculas. */
  buscarArtistaPorSlug(slug: string): Promise<ArtistaPublico | null>;
}

export const REPOSITORIO_CATALOGO = Symbol('REPOSITORIO_CATALOGO');
