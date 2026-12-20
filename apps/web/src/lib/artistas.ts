// Solo se usa en el servidor (páginas y metadatos).
import { cache } from 'react';
import { artistaPublicoSchema, type ArtistaPublico } from '@escena/tipos';
import { URL_API } from '@/config/publico';

/**
 * Pide el perfil público a la API (desde el servidor de la web).
 * Devuelve null si no existe. La respuesta se valida con el esquema compartido:
 * aunque venga de nuestra API, nada se pinta sin revisar (por ejemplo, enlaces solo https).
 * `cache` evita pedirlo dos veces en la misma visita (metadatos y página).
 */
export const buscarArtista = cache(
  async (slug: string): Promise<ArtistaPublico | null> => {
    const respuesta = await fetch(
      `${URL_API}/artistas/${encodeURIComponent(slug)}`,
      {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 60 },
      },
    );
    if (respuesta.status === 404) return null;
    if (!respuesta.ok)
      throw new Error(
        `La API respondió ${respuesta.status} al pedir un artista`,
      );
    return artistaPublicoSchema.parse(await respuesta.json());
  },
);
