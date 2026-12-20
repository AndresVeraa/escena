import type { ArtistaPublico } from '@escena/tipos';
import type { CancionEnCola } from '@/componentes/reproductor/ReproductorProvider';

/** Convierte la discografía de un artista en la cola del reproductor. */
export function colaDelArtista(artista: ArtistaPublico): CancionEnCola[] {
  const { nombre, slug, colores, esEjemplo, ciudad, generos } = artista;
  return artista.canciones.map((c) => ({
    ...c,
    artista: { nombre, slug, colores, esEjemplo, ciudad, generos },
  }));
}
