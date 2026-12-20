'use client';

import { useMemo } from 'react';
import {
  NOMBRES_TIPO_LANZAMIENTO,
  type ArtistaPublico,
  type CancionPublica,
  type LanzamientoPublico,
} from '@escena/tipos';
import { IconoPausa, IconoPlay } from '@/componentes/ui';
import { useReproductor } from '@/componentes/reproductor/ReproductorProvider';
import { formatearTiempo, tiempoEnPalabras } from '@/lib/tiempo';
import { colaDelArtista, posicionEnCola } from './cola';

/** La música del artista, agrupada por lanzamiento. Cada canción se elige por separado. */
export function ListaCanciones({ artista }: { artista: ArtistaPublico }) {
  const cola = useMemo(() => colaDelArtista(artista), [artista]);

  if (artista.lanzamientos.length === 0) {
    return (
      <p className="text-texto-secundario">
        Este artista todavía no ha subido canciones.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {artista.lanzamientos.map((lanzamiento) => (
        <Lanzamiento
          key={lanzamiento.id}
          lanzamiento={lanzamiento}
          alElegir={(cancionId) => ({
            cola,
            indice: posicionEnCola(cola, cancionId),
          })}
          slugArtista={artista.slug}
        />
      ))}
    </div>
  );
}

function Lanzamiento({
  lanzamiento,
  alElegir,
  slugArtista,
}: {
  lanzamiento: LanzamientoPublico;
  alElegir: (cancionId: string) => {
    cola: ReturnType<typeof colaDelArtista>;
    indice: number;
  };
  slugArtista: string;
}) {
  const total = lanzamiento.canciones.reduce(
    (s, c) => s + c.duracionSegundos,
    0,
  );
  const n = lanzamiento.canciones.length;
  const idTitulo = `lanzamiento-${lanzamiento.id}`;

  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-3">
      <header className="flex items-center gap-4">
        {/* <img> simple: next/image agrega estilos en línea que la CSP estricta bloquea. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={lanzamiento.portadaUrl}
          alt=""
          width={96}
          height={96}
          className="size-24 shrink-0 rounded-sm shadow-md"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 id={idTitulo} className="text-h3">
            {lanzamiento.titulo}
          </h3>
          <p className="text-texto-secundario">
            {NOMBRES_TIPO_LANZAMIENTO[lanzamiento.tipo]} ·{' '}
            {lanzamiento.fecha.slice(0, 4)}
          </p>
          <p className="text-caption text-texto-secundario">
            {n} {n === 1 ? 'canción' : 'canciones'} ·{' '}
            <span aria-hidden="true">{formatearTiempo(total)}</span>
            <span className="sr-only">{tiempoEnPalabras(total)}</span>
          </p>
        </div>
      </header>
      <ol className="flex flex-col gap-2">
        {lanzamiento.canciones.map((cancion, i) => (
          <FilaCancion
            key={cancion.id}
            cancion={cancion}
            numero={i + 1}
            slugArtista={slugArtista}
            alElegir={() => alElegir(cancion.id)}
          />
        ))}
      </ol>
    </section>
  );
}

function FilaCancion({
  cancion,
  numero,
  slugArtista,
  alElegir,
}: {
  cancion: CancionPublica;
  numero: number;
  slugArtista: string;
  alElegir: () => {
    cola: ReturnType<typeof colaDelArtista>;
    indice: number;
  };
}) {
  const { actual, reproduciendo, reproducir, alternar } = useReproductor();
  const esLaActual =
    actual?.id === cancion.id && actual.artista.slug === slugArtista;
  const sonando = esLaActual && reproduciendo;

  return (
    <li className="rounded-lg border border-borde bg-superficie">
      <button
        type="button"
        onClick={() => {
          if (esLaActual) return alternar();
          const { cola, indice } = alElegir();
          reproducir(cola, indice);
        }}
        aria-label={`${sonando ? 'Pausar' : 'Reproducir'} ${cancion.titulo}, ${tiempoEnPalabras(cancion.duracionSegundos)}`}
        className="flex min-h-14 w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-texto/6"
      >
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-sm tabular-nums bg-texto/8 ${esLaActual ? 'text-accion' : 'text-texto-secundario'}`}
        >
          {esLaActual ? sonando ? <IconoPausa /> : <IconoPlay /> : numero}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={`truncate font-semibold ${esLaActual ? 'text-accion' : ''}`}
          >
            {cancion.titulo}
          </span>
          {(cancion.explicito || esLaActual) && (
            <span className="flex items-center gap-2 text-texto-secundario">
              {cancion.explicito && (
                <span
                  className="rounded-sm bg-texto px-1.5 text-micro text-fondo"
                  aria-label="Contenido explícito"
                >
                  E
                </span>
              )}
              {esLaActual && (sonando ? 'Sonando' : 'En pausa')}
            </span>
          )}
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
}
