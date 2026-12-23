'use client';

import type { ArtistaPublico } from '@escena/tipos';
import { Boton, IconoPausa, IconoPlay } from '@/componentes/ui';
import { useReproductor } from '@/componentes/reproductor/ReproductorProvider';
import { colaDelArtista } from './cola';

const TAMANOS = {
  /** En la fila de acciones del perfil. */
  grande: 'h-14 px-7',
  /** En la barra superior cuando el encabezado se colapsa. */
  compacto: 'h-11 px-4',
} as const;

/** Acción principal del perfil (la única amarilla): escuchar al artista desde la primera canción. */
export function BotonEscuchar({
  artista,
  tamano = 'grande',
  className,
  tabIndex,
}: {
  artista: ArtistaPublico;
  tamano?: keyof typeof TAMANOS;
  className?: string;
  tabIndex?: number;
}) {
  const { actual, reproduciendo, reproducir, alternar } = useReproductor();
  const suenaEsteArtista = actual?.artista.slug === artista.slug;
  if (artista.lanzamientos.length === 0) return null;
  const clases = `${TAMANOS[tamano]} ${className ?? ''}`;

  if (suenaEsteArtista) {
    return (
      <Boton
        icono={reproduciendo ? <IconoPausa /> : <IconoPlay />}
        onClick={alternar}
        className={clases}
        tabIndex={tabIndex}
      >
        {reproduciendo ? 'Pausar' : 'Continuar'}
      </Boton>
    );
  }
  return (
    <Boton
      icono={<IconoPlay />}
      onClick={() => reproducir(colaDelArtista(artista), 0)}
      className={clases}
      tabIndex={tabIndex}
    >
      Escuchar
    </Boton>
  );
}
