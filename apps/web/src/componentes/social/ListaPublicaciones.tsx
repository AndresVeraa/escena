'use client';

import {
  comunidadArtistaSchema,
  paginaPublicacionesSchema,
  type PaginaPublicaciones,
} from '@escena/tipos';
import { usePaginas } from '@/lib/usePaginas';
import { TarjetaPublicacion } from './TarjetaPublicacion';
import { VerMas } from './VerMas';

const deArtistaSchema = comunidadArtistaSchema.transform(
  (c) => c.publicaciones,
);

/** Publicaciones de lo más nuevo a lo más viejo: el inicio, o las de un artista. */
export function ListaPublicaciones({
  inicial,
  artistaId,
}: {
  inicial: PaginaPublicaciones;
  artistaId?: string;
}) {
  const lista = usePaginas(
    inicial,
    artistaId ? `/comunidad/${artistaId}` : '/inicio',
    artistaId ? deArtistaSchema : paginaPublicacionesSchema,
  );
  return (
    <div className="flex flex-col gap-4">
      {lista.elementos.map((p) => (
        <TarjetaPublicacion key={`${p.id}-${p.bloqueo}`} publicacion={p} />
      ))}
      <VerMas {...lista} />
    </div>
  );
}
