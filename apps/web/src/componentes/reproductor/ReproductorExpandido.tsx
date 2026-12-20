'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BotonCompartir,
  IconoAnterior,
  IconoAtras,
  IconoBajar,
  IconoEstrella,
  IconoLibro,
  IconoPausa,
  IconoPlay,
  IconoSiguiente,
} from '@/componentes/ui';
import { BarraProgreso } from './BarraProgreso';
import { useReproductor } from './ReproductorProvider';
import { SelectorTema } from './SelectorTema';
import { temaQueSeVe, useEleccionTema } from './temas/preferencia';
import { TEMAS } from './temas/registro';

/**
 * Reproductor a pantalla completa. El encabezado y la fila inferior son iguales en
 * todos los temas; solo cambia el aparato (tocadiscos o casete).
 * Usa <dialog>: el foco queda dentro mientras está abierto y Esc lo cierra.
 */
export function ReproductorExpandido() {
  const {
    actual,
    expandido,
    cerrar,
    reproduciendo,
    cargando,
    alternar,
    anterior,
    siguiente,
    cola,
    indice,
    error,
    espera,
  } = useReproductor();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [eleccion] = useEleccionTema();
  // Id de la canción cuya historia está abierta: al cambiar de canción, se cierra sola.
  const [historiaDe, setHistoriaDe] = useState<string | null>(null);

  // Botón que abrió el reproductor: al cerrar, el foco vuelve a él.
  const origenDelFoco = useRef<HTMLElement | null>(null);
  const tituloHistoria = useRef<HTMLHeadingElement>(null);
  const botonHistoria = useRef<HTMLButtonElement>(null);
  const historiaYaAbierta = useRef(false);

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (expandido && !elemento.open) {
      origenDelFoco.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      elemento.showModal();
    }
    if (!expandido && elemento.open) elemento.close();
  }, [expandido]);

  // Se cierra con "Cerrar" o con Esc: en ambos casos el navegador emite "close".
  function alCerrar() {
    cerrar();
    origenDelFoco.current?.focus();
  }

  // Al abrir la historia, el foco va a su título; al volver, al botón "Ver historia".
  const historiaAbierta = historiaDe !== null && historiaDe === actual?.id;
  useEffect(() => {
    if (historiaAbierta) tituloHistoria.current?.focus();
    else if (historiaYaAbierta.current) botonHistoria.current?.focus();
    historiaYaAbierta.current = historiaAbierta;
  }, [historiaAbierta]);

  // Colores del artista para el degradado (CSSOM: compatible con la CSP estricta).
  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento || !actual) return;
    elemento.style.setProperty(
      '--artista-primario',
      actual.artista.colores.primario,
    );
    elemento.style.setProperty(
      '--artista-secundario',
      actual.artista.colores.secundario,
    );
  }, [actual]);

  if (!actual) return null;

  const tema = TEMAS[temaQueSeVe(eleccion, actual.artista.tema)];

  const verHistoria = historiaDe === actual.id && Boolean(actual.historia);

  return (
    <dialog
      ref={dialogo}
      aria-label={`Reproductor: ${actual.titulo}, de ${actual.artista.nombre}`}
      onClose={alCerrar}
      className="degradado-artista m-0 h-dvh max-h-none w-full max-w-none bg-fondo p-0 text-texto backdrop:bg-fondo"
    >
      {/* Velo: todo el texto va sobre al menos un 50% de oscuridad. */}
      <div className="flex min-h-full flex-col bg-fondo/55">
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 pt-3 pb-6">
          {/* Encabezado igual en todos los temas: Cerrar · origen · tema. */}
          <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <button
              type="button"
              onClick={cerrar}
              className="inline-flex min-h-11 items-center gap-1 rounded-md pr-2 font-semibold"
            >
              <IconoBajar />
              Cerrar
            </button>
            <p className="text-center text-texto-secundario">
              <span className="block text-micro tracking-wider uppercase">
                Reproduciendo desde
              </span>
              <span className="block truncate font-semibold text-texto">
                {actual.artista.nombre}
              </span>
            </p>
            <SelectorTema delArtista={actual.artista.tema} />
          </header>

          {verHistoria && actual.historia ? (
            <section
              className="flex flex-1 flex-col gap-4"
              aria-labelledby="titulo-historia"
            >
              <button
                type="button"
                onClick={() => setHistoriaDe(null)}
                className="inline-flex min-h-11 items-center gap-1 self-start font-semibold"
              >
                <IconoAtras />
                {tema.volver}
              </button>
              <h2
                id="titulo-historia"
                ref={tituloHistoria}
                tabIndex={-1}
                className="text-h1"
              >
                La historia de «{actual.titulo}»
              </h2>
              {actual.historia.split('\n\n').map((parrafo) => (
                <p key={parrafo.slice(0, 32)}>{parrafo}</p>
              ))}
              {/* Mientras lee, la música se puede pausar sin volver al tocadiscos. */}
              <div className="mt-2 flex items-center gap-3 rounded-lg border border-borde bg-superficie p-2">
                <button
                  type="button"
                  onClick={alternar}
                  aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-accion text-sobre-accion"
                >
                  {reproduciendo ? <IconoPausa /> : <IconoPlay />}
                </button>
                <BarraProgreso tiempos="derecha" className="flex-1" />
              </div>
            </section>
          ) : (
            <>
              <div className="overflow-hidden rounded-lg shadow-md">
                <tema.Aparato abierto={expandido} />
              </div>
              {/* Para lectores de pantalla: por qué el sonido tarda un instante. */}
              <p className="sr-only" aria-live="polite">
                {espera.pendiente ? tema.textoEspera : ''}
              </p>

              <div className="flex flex-col gap-1">
                <h2 className="text-h1">{actual.titulo}</h2>
                <p className="flex flex-wrap items-center gap-2 text-texto-secundario">
                  <span>{actual.artista.nombre}</span>
                  <span className="rounded-full border border-borde bg-superficie px-2 text-micro">
                    {actual.artista.ciudad} ·{' '}
                    {actual.artista.generos.join(', ')}
                  </span>
                  {actual.explicito && (
                    <span className="rounded-sm bg-texto px-1.5 text-micro text-fondo">
                      Explícito
                    </span>
                  )}
                </p>
              </div>

              <BarraProgreso />

              <div className="flex items-start justify-center gap-6">
                <button
                  type="button"
                  onClick={anterior}
                  className="inline-flex min-w-16 flex-col items-center gap-1 text-texto-secundario hover:text-texto"
                >
                  <span className="inline-flex size-12 items-center justify-center text-texto">
                    <IconoAnterior className="size-7" />
                  </span>
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={alternar}
                  aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
                  aria-busy={cargando}
                  className={`inline-flex size-16 items-center justify-center rounded-full bg-accion text-sobre-accion shadow-md ${cargando ? 'animate-pulse' : ''}`}
                >
                  {reproduciendo ? (
                    <IconoPausa className="size-7" />
                  ) : (
                    <IconoPlay className="size-7" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={siguiente}
                  disabled={indice + 1 >= cola.length}
                  className="inline-flex min-w-16 flex-col items-center gap-1 text-texto-secundario hover:text-texto disabled:opacity-40"
                >
                  <span className="inline-flex size-12 items-center justify-center text-texto">
                    <IconoSiguiente className="size-7" />
                  </span>
                  Siguiente
                </button>
              </div>
              {error && (
                <p role="alert" className="text-center text-error">
                  {error}
                </p>
              )}
            </>
          )}

          {/* Fila inferior igual en todos los temas. Favorito llega con las cuentas (fase 2). */}
          <div className="mt-auto flex flex-wrap justify-center gap-3">
            {actual.historia && !verHistoria && (
              <button
                type="button"
                ref={botonHistoria}
                onClick={() => setHistoriaDe(actual.id)}
                className="inline-flex h-12 items-center gap-2 rounded-md border-[1.5px] border-borde bg-superficie px-5 font-semibold hover:bg-texto/12"
              >
                <IconoLibro />
                Ver historia
              </button>
            )}
            <BotonCompartir
              ruta={`/${actual.artista.slug}`}
              titulo={`${actual.titulo} · ${actual.artista.nombre}`}
              texto={`Escucha «${actual.titulo}» de ${actual.artista.nombre} en Escena`}
            />
          </div>
          {actual.artista.esEjemplo && (
            <p className="flex items-center justify-center gap-2 text-center text-texto-secundario">
              <IconoEstrella className="size-4 text-accion" />
              Artista de ejemplo: el audio fue creado por computador para esta
              demostración.
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
