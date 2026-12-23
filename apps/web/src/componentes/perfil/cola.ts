import type { ArtistaPublico, LanzamientoPublico } from '@escena/tipos';
import { proximas } from '@/lib/fechas';
import type {
  CancionEnCola,
  LanzamientoEnCola,
} from '@/componentes/reproductor/ReproductorProvider';

type ArtistaEnCola = CancionEnCola['artista'];

function datosDelArtista(artista: ArtistaPublico): ArtistaEnCola {
  const {
    nombre,
    slug,
    colores,
    esEjemplo,
    ciudad,
    generos,
    tema,
    fotoUrl,
    biografiaCorta,
  } = artista;
  return {
    nombre,
    slug,
    colores,
    esEjemplo,
    ciudad,
    generos,
    tema,
    fotoUrl,
    biografiaCorta,
    proximaFecha: proximas(artista.fechas)[0] ?? null,
  };
}

/** Lo que viaja de un lanzamiento con cada una de sus canciones. */
export function lanzamientoEnCola(l: LanzamientoPublico): LanzamientoEnCola {
  return {
    id: l.id,
    titulo: l.titulo,
    tipo: l.tipo,
    portadaUrl: l.portadaUrl,
    pistas: l.canciones.map(({ id, duracionSegundos }) => ({
      id,
      duracionSegundos,
    })),
  };
}

/** Convierte la discografía de un artista en la cola: lanzamiento tras lanzamiento, en orden. */
export function colaDelArtista(artista: ArtistaPublico): CancionEnCola[] {
  const datos = datosDelArtista(artista);
  return artista.lanzamientos.flatMap((l) => {
    const lanzamiento = lanzamientoEnCola(l);
    return l.canciones.map((c) => ({
      ...c,
      portadaUrl: l.portadaUrl,
      lanzamiento,
      artista: datos,
    }));
  });
}

/** Posición de una canción en la cola del artista (-1 si no está). */
export function posicionEnCola(cola: CancionEnCola[], cancionId: string) {
  return cola.findIndex((c) => c.id === cancionId);
}
