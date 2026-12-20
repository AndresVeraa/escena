'use client';

import {
  IconoAnterior,
  IconoPausa,
  IconoPlay,
  IconoSiguiente,
  IconoSubir,
} from '@/componentes/ui';
import { BarraProgreso } from './BarraProgreso';
import { NOMBRES_TEMA_REPRODUCTOR } from '@escena/tipos';
import { useReproductor } from './ReproductorProvider';
import { temaQueSeVe, useEleccionTema } from './temas/preferencia';

/** Barra del reproductor (72 px). Aparece cuando hay algo sonando y sigue al navegar. */
export function BarraReproductor() {
  const {
    actual,
    reproduciendo,
    cargando,
    alternar,
    anterior,
    siguiente,
    expandir,
    cola,
    indice,
  } = useReproductor();
  const [eleccion] = useEleccionTema();
  if (!actual) return null;

  const botonIcono =
    'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-texto hover:bg-texto/10 disabled:opacity-40';

  return (
    <div
      role="region"
      aria-label="Reproductor"
      className="vidrio fixed inset-x-0 bottom-0 z-30 h-[72px] border-t border-borde bg-fondo/80 shadow-reproductor"
    >
      <div className="mx-auto flex h-full max-w-6xl items-center gap-3 px-3 md:px-6">
        {/* Portada y título: tocarlos abre el reproductor. */}
        <button
          type="button"
          onClick={expandir}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left md:max-w-xs"
          aria-label={`Abrir reproductor: ${actual.titulo}, de ${actual.artista.nombre}`}
        >
          {/* <img> simple: next/image agrega estilos en línea que la CSP estricta bloquea. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={actual.portadaUrl}
            alt=""
            width={48}
            height={48}
            className="size-12 shrink-0 rounded-sm"
          />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{actual.titulo}</span>
            <span className="truncate text-texto-secundario">
              {actual.artista.nombre}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1 md:flex-1 md:justify-center md:gap-2">
          <button
            type="button"
            onClick={anterior}
            aria-label="Anterior"
            className={`${botonIcono} hidden md:inline-flex`}
          >
            <IconoAnterior />
          </button>
          <button
            type="button"
            onClick={alternar}
            aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
            aria-busy={cargando}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-texto text-fondo"
          >
            {reproduciendo ? <IconoPausa /> : <IconoPlay />}
          </button>
          <button
            type="button"
            onClick={siguiente}
            disabled={indice + 1 >= cola.length}
            aria-label="Siguiente"
            className={botonIcono}
          >
            <IconoSiguiente />
          </button>
          <BarraProgreso tiempos="derecha" className="hidden flex-1 lg:flex" />
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {/* El tema se cambia en el reproductor abierto; aquí solo se muestra. */}
          <span className="rounded-full border border-borde bg-superficie px-3 py-1 text-texto-secundario">
            Tema:{' '}
            {
              NOMBRES_TEMA_REPRODUCTOR[
                temaQueSeVe(eleccion, actual.artista.tema)
              ]
            }
          </span>
          <button
            type="button"
            onClick={expandir}
            className="inline-flex h-11 items-center gap-2 rounded-md border border-borde bg-superficie px-4 font-semibold hover:bg-texto/10"
          >
            <IconoSubir />
            Expandir reproductor
          </button>
        </div>
        <button
          type="button"
          onClick={expandir}
          aria-label="Abrir reproductor"
          className={`${botonIcono} md:hidden`}
        >
          <IconoSubir />
        </button>
      </div>
    </div>
  );
}
