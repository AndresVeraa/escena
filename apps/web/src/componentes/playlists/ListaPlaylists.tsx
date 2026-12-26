import Link from 'next/link';
import type { ResumenPlaylist } from '@escena/tipos';
import { IconoCandado } from '@/componentes/ui';
import { PortadaPlaylist } from './PortadaPlaylist';

export function ListaPlaylists({
  playlists,
  conAutor = false,
}: {
  playlists: ResumenPlaylist[];
  conAutor?: boolean;
}) {
  return (
    <ul className="-mx-2 grid grid-cols-1 gap-x-8 md:grid-cols-2">
      {playlists.map((p) => (
        <li key={p.id}>
          <Link
            href={`/playlists/${p.id}`}
            className="flex min-h-18 items-center gap-3 rounded-md px-2 py-2 transition-colors duration-200 hover:bg-texto/6"
          >
            <PortadaPlaylist portadas={p.portadas} />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{p.nombre}</span>
              <span className="flex items-center gap-1 text-texto-secundario">
                {!conAutor && !p.publica && (
                  <IconoCandado className="size-4 shrink-0" />
                )}
                <span className="truncate">
                  {conAutor
                    ? `De ${p.autor}`
                    : p.publica
                      ? 'Pública'
                      : 'Privada'}{' '}
                  · {p.cantidad} {p.cantidad === 1 ? 'canción' : 'canciones'}
                </span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
