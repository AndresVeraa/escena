'use client';

import type { ArtistaPublico } from '@escena/tipos';
import { IconoPausa, IconoPlay } from '@/componentes/ui';
import { useReproductor } from '@/componentes/reproductor/ReproductorProvider';
import { formatearTiempo, tiempoEnPalabras } from '@/lib/tiempo';
import { colaDelArtista } from './cola';

export function ListaCanciones({ artista }: { artista: ArtistaPublico }) {
  const { actual, reproduciendo, reproducir, alternar } = useReproductor();

  if (artista.canciones.length === 0) {
    return (
      <p className="text-texto-secundario">
        Este artista todavía no ha subido canciones.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-2">
      {artista.canciones.map((cancion, i) => {
        const esLaActual =
          actual?.id === cancion.id && actual.artista.slug === artista.slug;
        const sonando = esLaActual && reproduciendo;
        return (
          <li
            key={cancion.id}
            className="rounded-lg border border-borde bg-superficie"
          >
            <button
              type="button"
              onClick={() =>
                esLaActual ? alternar() : reproducir(colaDelArtista(artista), i)
              }
              aria-label={`${sonando ? 'Pausar' : 'Reproducir'} ${cancion.titulo}, ${tiempoEnPalabras(cancion.duracionSegundos)}`}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-texto/6"
            >
              <span className="relative shrink-0">
                {/* <img> simple: next/image agrega estilos en línea que la CSP estricta bloquea. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cancion.portadaUrl}
                  alt=""
                  width={56}
                  height={56}
                  className="size-14 rounded-sm"
                />
                <span className="absolute inset-0 flex items-center justify-center rounded-sm bg-fondo/50">
                  {sonando ? <IconoPausa /> : <IconoPlay />}
                </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className={`truncate font-semibold ${esLaActual ? 'text-accion' : ''}`}
                >
                  {cancion.titulo}
                </span>
                <span className="flex items-center gap-2 text-texto-secundario">
                  {cancion.explicito && (
                    <span
                      className="rounded-sm bg-texto px-1.5 text-micro text-fondo"
                      aria-label="Contenido explícito"
                    >
                      E
                    </span>
                  )}
                  {esLaActual
                    ? sonando
                      ? 'Sonando'
                      : 'En pausa'
                    : artista.nombre}
                </span>
              </span>
              <span
                className="shrink-0 pr-2 tabular-nums text-texto-secundario"
                aria-hidden="true"
              >
                {formatearTiempo(cancion.duracionSegundos)}
              </span>
            </button>
            {cancion.historia && (
              <details className="group border-t border-borde px-4">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-texto-secundario hover:text-texto">
                  Ver historia
                </summary>
                <div className="flex flex-col gap-3 pb-4">
                  {cancion.historia.split('\n\n').map((p) => (
                    <p key={p.slice(0, 32)}>{p}</p>
                  ))}
                </div>
              </details>
            )}
          </li>
        );
      })}
    </ol>
  );
}
