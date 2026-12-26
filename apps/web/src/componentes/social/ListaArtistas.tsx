import Link from 'next/link';
import type { ResumenArtista } from '@escena/tipos';
import { Avatar } from '@/componentes/ui';
import { InsigniaFundador } from './Insignias';
import { BotonSeguir } from './Marcas';

/** Artistas en filas, con "Seguir". */
export function ListaArtistas({ artistas }: { artistas: ResumenArtista[] }) {
  return (
    <ul className="-mx-2 grid grid-cols-1 gap-x-8 md:grid-cols-2">
      {artistas.map((a) => (
        <li
          key={a.id}
          className="flex items-center gap-2 rounded-md pr-2 transition-colors duration-200 hover:bg-texto/6"
        >
          <Link
            href={`/${a.slug}`}
            className="flex min-h-18 min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2"
          >
            <Avatar nombre={a.nombre} colores={a.colores} />
            <span className="min-w-0">
              <span className="flex items-center gap-2">
                <span className="truncate font-semibold">{a.nombre}</span>
                {a.fundador && <InsigniaFundador compacta />}
              </span>
              <span className="block truncate text-texto-secundario">
                {a.esEjemplo && 'Ejemplo · '}
                {a.ciudad} · {a.generos.join(', ')}
              </span>
            </span>
          </Link>
          <BotonSeguir artista={a} className="h-11 px-4" />
        </li>
      ))}
    </ul>
  );
}

/** Artistas en carrusel, con su foto. */
export function CarruselArtistas({ artistas }: { artistas: ResumenArtista[] }) {
  return (
    <ul className="carrusel -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 md:-mx-6 md:px-6">
      {artistas.map((a) => (
        <li key={a.id} className="w-60 shrink-0 md:w-72">
          <Link
            href={`/${a.slug}`}
            className="group flex flex-col gap-3 rounded-md"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={a.fotoUrl}
              alt=""
              width={288}
              height={192}
              loading="lazy"
              className="aspect-3/2 w-full rounded-lg object-cover object-[70%_50%] shadow-md transition-[filter] duration-200 group-hover:brightness-110"
            />
            <span className="flex flex-col">
              <span className="flex items-center gap-2">
                <span className="truncate font-display text-h3">
                  {a.nombre}
                </span>
                {a.fundador && <InsigniaFundador compacta />}
              </span>
              <span className="truncate text-texto-secundario">
                {a.ciudad} · {a.generos.join(', ')}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
