'use client';

import type { ArtistaPublico } from '@escena/tipos';
import { Boton, IconoPausa, IconoPlay } from '@/componentes/ui';
import { useReproductor } from '@/componentes/reproductor/ReproductorProvider';
import { colaDelArtista } from './cola';

/** Acción principal del perfil (la única amarilla): escuchar al artista desde la primera canción. */
export function BotonEscuchar({ artista }: { artista: ArtistaPublico }) {
  const { actual, reproduciendo, reproducir, alternar } = useReproductor();
  const suenaEsteArtista = actual?.artista.slug === artista.slug;
  if (artista.lanzamientos.length === 0) return null;

  if (suenaEsteArtista) {
    return (
      <Boton
        icono={reproduciendo ? <IconoPausa /> : <IconoPlay />}
        onClick={alternar}
      >
        {reproduciendo ? 'Pausar' : 'Continuar'}
      </Boton>
    );
  }
  return (
    <Boton
      icono={<IconoPlay />}
      onClick={() => reproducir(colaDelArtista(artista), 0)}
    >
      Escuchar
    </Boton>
  );
}
