'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  NOMBRES_TEMA_REPRODUCTOR,
  TEMAS_REPRODUCTOR,
  type TemaReproductor,
} from '@escena/tipos';
import { IconoBajar } from '@/componentes/ui';
import { temaQueSeVe, useEleccionTema } from './temas/preferencia';

/**
 * Selector del tema del reproductor, en el encabezado. Cada artista elige su tema;
 * quien escucha puede cambiarlo y su elección se guarda en su equipo. Elegir el del
 * artista vuelve a mostrar cada perfil con el suyo.
 */
export function SelectorTema({ delArtista }: { delArtista: TemaReproductor }) {
  const [eleccion, elegir] = useEleccionTema();
  const visto = temaQueSeVe(eleccion, delArtista);
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const contenedor = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLFieldSetElement>(null);

  // Al abrir, el foco va a la opción marcada.
  useEffect(() => {
    if (abierto)
      panel.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
  }, [abierto]);

  // Un toque fuera del selector lo cierra.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  return (
    <div
      ref={contenedor}
      className="relative"
      onBlur={(e) => {
        // Si el foco sale del selector (con Tab), se cierra.
        if (!contenedor.current?.contains(e.relatedTarget as Node | null))
          setAbierto(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !abierto) return;
        // Esc cierra el selector, no el reproductor.
        e.preventDefault();
        e.stopPropagation();
        setAbierto(false);
        boton.current?.focus();
      }}
    >
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => setAbierto((a) => !a)}
        className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-superficie pr-2 pl-3 font-semibold transition-colors duration-200 hover:bg-texto/14"
      >
        {NOMBRES_TEMA_REPRODUCTOR[visto]}
        <span className="sr-only">: cambiar el tema del reproductor</span>
        <IconoBajar className="size-5" />
      </button>
      {abierto && (
        <div
          id={id}
          className="absolute top-full right-0 z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-lg bg-campo p-4 shadow-md"
        >
          <fieldset ref={panel} className="flex flex-col gap-1">
            <legend className="mb-2 font-semibold">Tema del reproductor</legend>
            {TEMAS_REPRODUCTOR.map((tema) => (
              <label
                key={tema}
                className="flex min-h-11 cursor-pointer items-center gap-3"
              >
                <input
                  type="radio"
                  name={`${id}-tema`}
                  checked={visto === tema}
                  onChange={() =>
                    elegir(tema === delArtista ? 'artista' : tema)
                  }
                  className="size-5 accent-accion"
                />
                <span>
                  {NOMBRES_TEMA_REPRODUCTOR[tema]}
                  {tema === delArtista && (
                    <span className="block text-texto-secundario">
                      El que eligió el artista
                    </span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
          <p className="mt-3 text-texto-secundario">
            Tu elección se guarda en este equipo. Con la del artista, cada
            perfil se ve con la suya.
          </p>
        </div>
      )}
    </div>
  );
}
