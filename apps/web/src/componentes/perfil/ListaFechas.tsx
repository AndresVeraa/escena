import Link from 'next/link';
import type { FechaPublica } from '@escena/tipos';
import { fechaCorta, fechaLarga, hora } from '@/lib/fechas';

type Fecha = FechaPublica & { artista?: { nombre: string; slug: string } };

/** Conciertos en filas. Con `artista`, dice de quién es cada uno. */
export function ListaFechas({ fechas }: { fechas: Fecha[] }) {
  return (
    <ul className="-mx-2 flex flex-col">
      {fechas.map((f) => {
        const [dia, mes] = fechaCorta(f.fecha).split(' ');
        return (
          <li
            key={f.id}
            className="flex flex-wrap items-center gap-4 rounded-md p-2"
          >
            <span
              className="flex size-14 shrink-0 flex-col items-center justify-center rounded-md bg-superficie font-display text-h3 leading-none"
              aria-hidden="true"
            >
              <span>{dia}</span>
              <span className="text-leyenda text-texto-secundario uppercase">
                {mes}
              </span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              {f.artista && (
                <Link
                  href={`/${f.artista.slug}`}
                  className="-my-2 inline-flex min-h-11 items-center self-start font-semibold hover:underline"
                >
                  {f.artista.nombre}
                </Link>
              )}
              <span className={f.artista ? '' : 'font-semibold'}>
                {f.lugar}
              </span>
              <span className="text-texto-secundario">
                <time dateTime={f.fecha}>
                  {fechaLarga(f.fecha)} · {hora(f.fecha)}
                </time>{' '}
                · {f.ciudad}
              </span>
            </span>
            {f.boletasUrl && (
              <a
                href={f.boletasUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center rounded-full bg-superficie px-5 font-semibold transition-colors duration-200 hover:bg-texto/14"
              >
                Boletas
                <span className="sr-only">
                  {' '}
                  para {f.lugar} (se abre en otra pestaña)
                </span>
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
