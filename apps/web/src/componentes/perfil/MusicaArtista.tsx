'use client';

import { useId, useMemo, useState } from 'react';
import {
  NOMBRES_TIPO_LANZAMIENTO,
  type ArtistaPublico,
  type LanzamientoPublico,
} from '@escena/tipos';
import { IconoPlay, unirClases } from '@/componentes/ui';
import {
  useReproductor,
  type CancionEnCola,
} from '@/componentes/reproductor/ReproductorProvider';
import { formatearTiempo, tiempoEnPalabras } from '@/lib/tiempo';
import { colaDelArtista, posicionEnCola } from './cola';
import { Ecualizador } from './Ecualizador';

/** Cuántas canciones se ven antes de "Ver todas". */
const CANCIONES_VISIBLES = 5;

function useColaDelArtista(artista: ArtistaPublico) {
  return useMemo(() => colaDelArtista(artista), [artista]);
}

/** Reproduce un lanzamiento desde su primera canción, dentro de la cola del artista. */
function useReproducirLanzamiento(artista: ArtistaPublico) {
  const cola = useColaDelArtista(artista);
  const { reproducir, actual, reproduciendo, alternar } = useReproductor();
  return {
    suena: (l: LanzamientoPublico) =>
      actual?.artista.slug === artista.slug && actual.lanzamiento.id === l.id,
    reproduciendo,
    elegir: (l: LanzamientoPublico) => {
      if (
        actual?.artista.slug === artista.slug &&
        actual.lanzamiento.id === l.id
      )
        return alternar();
      reproducir(cola, posicionEnCola(cola, l.canciones[0].id));
    },
  };
}

function datosLanzamiento(l: LanzamientoPublico) {
  const n = l.canciones.length;
  return `${NOMBRES_TIPO_LANZAMIENTO[l.tipo]} · ${l.fecha.slice(0, 4)} · ${n} ${n === 1 ? 'canción' : 'canciones'}`;
}

/** Título de sección: a la izquierda, grande, sin caja. */
export function TituloSeccion({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <h2 id={id} className="text-h3 md:text-h2">
      {children}
    </h2>
  );
}

/** "Lo nuevo": el último lanzamiento, como tarjeta que se toca entera. */
export function LoNuevo({ artista }: { artista: ArtistaPublico }) {
  const { suena, reproduciendo, elegir } = useReproducirLanzamiento(artista);
  const ultimo = artista.lanzamientos[0];
  if (!ultimo) return null;
  const sonando = suena(ultimo);

  return (
    <section aria-labelledby="titulo-lo-nuevo" className="flex flex-col gap-4">
      <TituloSeccion id="titulo-lo-nuevo">Lo nuevo</TituloSeccion>
      <button
        type="button"
        onClick={() => elegir(ultimo)}
        aria-label={`${sonando && reproduciendo ? 'Pausar' : 'Reproducir'} ${NOMBRES_TIPO_LANZAMIENTO[ultimo.tipo]} ${ultimo.titulo}`}
        className="group flex items-center gap-4 rounded-lg bg-superficie p-3 text-left transition-[background-color,scale] duration-200 ease-estandar hover:bg-texto/12 active:scale-[0.98] md:max-w-xl"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ultimo.portadaUrl}
          alt=""
          width={128}
          height={128}
          className="size-28 shrink-0 rounded-md shadow-md md:size-32"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-leyenda text-texto-secundario">
            {datosLanzamiento(ultimo)}
          </span>
          <span className="truncate font-display text-h3">{ultimo.titulo}</span>
          <span className="mt-2 inline-flex items-center gap-2 font-semibold">
            {sonando ? (
              <>
                <Ecualizador activo={reproduciendo} />
                <span className="text-accion">
                  {reproduciendo ? 'Sonando' : 'En pausa'}
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-texto text-fondo transition-transform duration-200 group-hover:scale-105">
                  <IconoPlay className="size-4" />
                </span>
                Escuchar
              </>
            )}
          </span>
        </span>
      </button>
    </section>
  );
}

/** Canciones del artista en filas sin borde, numeradas. Cada una se elige sola. */
export function CancionesArtista({ artista }: { artista: ArtistaPublico }) {
  const cola = useColaDelArtista(artista);
  const [todas, setTodas] = useState(false);
  const idLista = useId();

  if (cola.length === 0) {
    return (
      <section
        aria-labelledby="titulo-canciones"
        className="flex flex-col gap-4"
      >
        <TituloSeccion id="titulo-canciones">Canciones</TituloSeccion>
        <p className="text-texto-secundario">
          Este artista todavía no ha subido canciones.
        </p>
      </section>
    );
  }

  const visibles = todas ? cola : cola.slice(0, CANCIONES_VISIBLES);

  return (
    <section aria-labelledby="titulo-canciones" className="flex flex-col gap-2">
      <TituloSeccion id="titulo-canciones">Canciones</TituloSeccion>
      <ol id={idLista} className="-mx-2 flex flex-col">
        {visibles.map((cancion, i) => (
          <FilaCancion
            key={cancion.id}
            cancion={cancion}
            numero={i + 1}
            cola={cola}
          />
        ))}
      </ol>
      {cola.length > CANCIONES_VISIBLES && (
        <button
          type="button"
          aria-expanded={todas}
          aria-controls={idLista}
          onClick={() => setTodas((t) => !t)}
          className="inline-flex min-h-11 items-center self-start font-semibold text-texto-secundario hover:text-texto"
        >
          {todas ? 'Ver menos' : `Ver todas (${cola.length})`}
        </button>
      )}
    </section>
  );
}

function FilaCancion({
  cancion,
  numero,
  cola,
}: {
  cancion: CancionEnCola;
  numero: number;
  cola: CancionEnCola[];
}) {
  const { actual, reproduciendo, reproducir, alternar } = useReproductor();
  const esLaActual =
    actual?.id === cancion.id && actual.artista.slug === cancion.artista.slug;
  const sonando = esLaActual && reproduciendo;

  return (
    <li className="flex flex-col">
      <button
        type="button"
        onClick={() => {
          if (esLaActual) return alternar();
          reproducir(cola, posicionEnCola(cola, cancion.id));
        }}
        aria-label={`${sonando ? 'Pausar' : 'Reproducir'} ${cancion.titulo}, ${tiempoEnPalabras(cancion.duracionSegundos)}`}
        className="flex min-h-16 w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors duration-200 hover:bg-texto/6"
      >
        <span className="flex w-6 shrink-0 justify-center tabular-nums text-texto-secundario">
          {esLaActual ? <Ecualizador activo={sonando} /> : numero}
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={cancion.portadaUrl}
          alt=""
          width={48}
          height={48}
          className="size-12 shrink-0 rounded-sm"
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={unirClases(
              'truncate font-semibold',
              esLaActual && 'text-accion',
            )}
          >
            {cancion.titulo}
          </span>
          <span className="flex min-w-0 items-center gap-2 text-texto-secundario">
            {cancion.explicito && (
              <span
                className="shrink-0 rounded-sm bg-texto-secundario px-1.5 text-micro text-fondo"
                aria-label="Contenido explícito"
              >
                E
              </span>
            )}
            <span className="truncate">
              {esLaActual
                ? sonando
                  ? 'Sonando'
                  : 'En pausa'
                : cancion.lanzamiento.titulo}
            </span>
          </span>
        </span>
        <span
          className="shrink-0 tabular-nums text-texto-secundario"
          aria-hidden="true"
        >
          {formatearTiempo(cancion.duracionSegundos)}
        </span>
      </button>
      {cancion.historia && (
        <details className="group pl-[6.5rem]">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 font-semibold text-texto-secundario hover:text-texto">
            <span
              aria-hidden="true"
              className="inline-block transition-transform duration-200 group-open:rotate-90"
            >
              ›
            </span>
            Ver historia
            <span className="sr-only"> de {cancion.titulo}</span>
          </summary>
          <div className="flex max-w-prose flex-col gap-3 pb-4">
            {cancion.historia.split('\n\n').map((p) => (
              <p key={p.slice(0, 32)}>{p}</p>
            ))}
          </div>
        </details>
      )}
    </li>
  );
}

type Filtro = 'todo' | 'albumes' | 'sencillos-y-ep';
const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todo', texto: 'Todo' },
  { id: 'albumes', texto: 'Álbumes' },
  { id: 'sencillos-y-ep', texto: 'Sencillos y EP' },
];

/**
 * Discografía en carrusel horizontal, con filtros solo si hay de los dos tipos.
 * Con un solo lanzamiento no se muestra: ya está en "Lo nuevo".
 */
export function Discografia({ artista }: { artista: ArtistaPublico }) {
  const { suena, reproduciendo, elegir } = useReproducirLanzamiento(artista);
  const [filtro, setFiltro] = useState<Filtro>('todo');
  const lanzamientos = artista.lanzamientos;
  if (lanzamientos.length < 2) return null;

  const hayAlbumes = lanzamientos.some((l) => l.tipo === 'album');
  const hayCortos = lanzamientos.some((l) => l.tipo !== 'album');
  const visibles = lanzamientos.filter((l) =>
    filtro === 'todo'
      ? true
      : filtro === 'albumes'
        ? l.tipo === 'album'
        : l.tipo !== 'album',
  );

  return (
    <section
      aria-labelledby="titulo-discografia"
      className="flex flex-col gap-4"
    >
      <TituloSeccion id="titulo-discografia">Discografía</TituloSeccion>
      {hayAlbumes && hayCortos && (
        <div
          role="group"
          aria-label="Filtrar la discografía"
          className="flex gap-2"
        >
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className="inline-flex min-h-11 items-center rounded-full bg-superficie px-4 font-semibold transition-colors duration-200 hover:bg-texto/14 aria-pressed:bg-texto aria-pressed:text-fondo"
            >
              {f.texto}
            </button>
          ))}
        </div>
      )}
      <ul className="carrusel -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 md:-mx-6 md:px-6">
        {visibles.map((l) => {
          const sonando = suena(l);
          return (
            <li key={l.id} className="w-40 shrink-0 md:w-48">
              <button
                type="button"
                onClick={() => elegir(l)}
                aria-label={`${sonando && reproduciendo ? 'Pausar' : 'Reproducir'} ${NOMBRES_TIPO_LANZAMIENTO[l.tipo]} ${l.titulo}, ${l.fecha.slice(0, 4)}`}
                className="flex w-full flex-col gap-2 rounded-md text-left transition-[scale] duration-200 ease-estandar active:scale-[0.97]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={l.portadaUrl}
                  alt=""
                  width={192}
                  height={192}
                  className="aspect-square w-full rounded-md shadow-md"
                />
                <span className="flex items-center gap-2">
                  {sonando && <Ecualizador activo={reproduciendo} />}
                  <span
                    className={unirClases(
                      'truncate font-semibold',
                      sonando && 'text-accion',
                    )}
                  >
                    {l.titulo}
                  </span>
                </span>
                <span className="-mt-2 text-leyenda text-texto-secundario">
                  {l.fecha.slice(0, 4)} · {NOMBRES_TIPO_LANZAMIENTO[l.tipo]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
