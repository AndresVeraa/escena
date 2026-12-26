'use client';

import type { ReactNode } from 'react';
import { IconoCandado, unirClases } from '@/componentes/ui';
import { Ecualizador } from '@/componentes/perfil/Ecualizador';
import {
  useReproductor,
  type CancionEnCola,
} from '@/componentes/reproductor/ReproductorProvider';
import { BotonGuardar } from '@/componentes/social/Marcas';
import { formatearTiempo, tiempoEnPalabras } from '@/lib/tiempo';
import { MenuCancion } from './MenuCancion';

/** Etiqueta "E" de contenido explícito. */
export function MarcaExplicito() {
  return (
    <span
      role="img"
      aria-label="Contenido explícito"
      className="shrink-0 rounded-sm bg-texto-secundario px-1.5 text-micro text-fondo"
    >
      E
    </span>
  );
}

/** Fila sin borde: portada, título, detalle, corazón y ⋯. Tocarla la reproduce o la pausa. */
export function FilaCancion({
  cancion,
  cola,
  numero,
  detalle = 'artista',
  menu,
  antes,
}: {
  cancion: CancionEnCola;
  /** La lista donde está: al terminar sigue la próxima. */
  cola: CancionEnCola[];
  numero?: number;
  /** Qué va debajo del título. */
  detalle?: 'artista' | 'lanzamiento';
  menu?: (cerrar: () => void) => ReactNode;
  antes?: ReactNode;
}) {
  const { actual, reproduciendo, tocarDeLista } = useReproductor();
  const esLaActual = actual?.id === cancion.id;
  const sonando = esLaActual && reproduciendo;
  const quien =
    detalle === 'artista' ? cancion.artista.nombre : cancion.lanzamiento.titulo;

  return (
    <div className="flex items-center rounded-md transition-colors duration-200 hover:bg-texto/6">
      {antes}
      <button
        type="button"
        onClick={() => tocarDeLista(cola, cancion.id)}
        aria-label={`${sonando ? 'Pausar' : 'Reproducir'} ${cancion.titulo}, ${quien}, ${tiempoEnPalabras(cancion.duracionSegundos)}${cancion.explicito ? ', contenido explícito' : ''}`}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2 text-left"
      >
        {numero !== undefined && (
          <span className="flex w-6 shrink-0 justify-center text-texto-secundario tabular-nums">
            {esLaActual ? <Ecualizador activo={sonando} /> : numero}
          </span>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={cancion.portadaUrl}
          alt=""
          width={48}
          height={48}
          className="size-12 shrink-0 rounded-sm object-cover"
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
            {cancion.explicito && <MarcaExplicito />}
            {numero === undefined && esLaActual && (
              <Ecualizador activo={sonando} />
            )}
            <span className="truncate">{quien}</span>
          </span>
        </span>
        {cancion.bloqueo && (
          <IconoCandado className="size-5 shrink-0 text-texto-secundario" />
        )}
        <span
          className="hidden shrink-0 text-texto-secundario tabular-nums md:block"
          aria-hidden="true"
        >
          {formatearTiempo(cancion.duracionSegundos)}
        </span>
      </button>
      {!cancion.publicacionId && <BotonGuardar cancion={cancion} />}
      <MenuCancion cancion={cancion} extra={menu} />
    </div>
  );
}

export function ListaCanciones({
  canciones,
  numeradas = false,
  detalle,
}: {
  canciones: CancionEnCola[];
  numeradas?: boolean;
  detalle?: 'artista' | 'lanzamiento';
}) {
  return (
    <ol className="-mx-2 flex flex-col">
      {canciones.map((c, i) => (
        <li key={c.id}>
          <FilaCancion
            cancion={c}
            cola={canciones}
            numero={numeradas ? i + 1 : undefined}
            detalle={detalle}
          />
        </li>
      ))}
    </ol>
  );
}
