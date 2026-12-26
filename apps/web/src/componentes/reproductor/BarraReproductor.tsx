'use client';

import { useEffect, useRef } from 'react';
import {
  IconoAnterior,
  IconoPausa,
  IconoPlay,
  IconoSiguiente,
  IconoSubir,
} from '@/componentes/ui';
import { animarResorte, reducirMovimiento, RESORTES } from '@/lib/resorte';
import { BotonGuardar } from '@/componentes/social/Marcas';
import { BarraProgreso } from './BarraProgreso';
import { InsigniaSinPerdida } from './InsigniaSinPerdida';
import { useReproductor } from './ReproductorProvider';
import { temaQueSeVe, useEleccionTema } from './temas/preferencia';
import { precargarImagen, precargarTema } from './temas/precarga';

/** Distancia (px) que hay que deslizar para cambiar de canción o abrir el reproductor. */
const UMBRAL_LATERAL = 72;
const UMBRAL_ARRIBA = 40;

/**
 * Mini reproductor (72 px, docs/patrones-de-diseno.md, sección 3). Aparece cuando hay
 * algo sonando y sigue al navegar.
 * - Sin borde: el fondo toma un tono oscuro del color del artista y la línea de progreso
 *   va en el borde de abajo.
 * - Deslizar a los lados cambia de canción (con botones equivalentes); deslizar hacia
 *   arriba o tocarlo abre el reproductor grande.
 * La portada lleva `data-portada-mini`: el reproductor grande la usa para su transición.
 */
export function BarraReproductor() {
  const {
    actual,
    reproduciendo,
    cargando,
    alternar,
    anterior,
    siguiente,
    expandir,
    expandido,
    cola,
    indice,
    leerTiempo,
    duracion,
    sinPerdida,
  } = useReproductor();
  const barra = useRef<HTMLDivElement>(null);
  const info = useRef<HTMLButtonElement>(null);
  const linea = useRef<HTMLDivElement>(null);
  // Hacia dónde se deslizó la última vez: la canción nueva entra desde el otro lado.
  const entradaDesde = useRef(0);
  const arrastre = useRef<{
    x: number;
    y: number;
    dx: number;
    activo: boolean;
    eje: 'x' | 'y' | null;
  } | null>(null);
  const huboArrastre = useRef(false);
  const [eleccion] = useEleccionTema();
  const temaVisible = actual
    ? temaQueSeVe(eleccion, actual.artista.tema)
    : null;

  // Apenas aparece el mini reproductor, se precargan las capas del aparato y la
  // portada: al abrir el reproductor grande, el aparato ya está listo para mostrarse.
  useEffect(() => {
    if (temaVisible) void precargarTema(temaVisible);
  }, [temaVisible]);
  useEffect(() => {
    if (actual) void precargarImagen(actual.portadaUrl);
  }, [actual]);

  const haySiguiente = indice + 1 < cola.length;

  // Tono oscuro del color del artista (CSSOM: compatible con la CSP estricta).
  useEffect(() => {
    if (!actual || !barra.current) return;
    barra.current.style.setProperty(
      '--artista-primario',
      actual.artista.colores.primario,
    );
  }, [actual]);

  // Línea de progreso: se dibuja en cada fotograma mientras suena (solo transform).
  useEffect(() => {
    const elemento = linea.current;
    if (!elemento) return;
    let cuadro = 0;
    const dibujar = () => {
      const p = duracion > 0 ? Math.min(leerTiempo() / duracion, 1) : 0;
      elemento.style.transform = `scaleX(${p})`;
      if (reproduciendo) cuadro = requestAnimationFrame(dibujar);
    };
    dibujar();
    return () => cancelAnimationFrame(cuadro);
  }, [reproduciendo, duracion, leerTiempo, actual?.id]);

  // La canción nueva entra deslizándose desde el lado contrario al gesto.
  useEffect(() => {
    const elemento = info.current;
    const desde = entradaDesde.current;
    entradaDesde.current = 0;
    if (!elemento || !desde || reducirMovimiento()) return;
    const animacion = animarResorte({
      desde,
      hasta: 0,
      config: RESORTES.firme,
      escala: Math.abs(desde),
      alCambiar: (x) => {
        elemento.style.transform = `translate3d(${x}px, 0, 0)`;
        elemento.style.opacity = String(1 - Math.min(Math.abs(x) / 160, 0.6));
      },
    });
    return () => animacion.detener();
  }, [actual?.id]);

  if (!actual) return null;

  function volverAlCentro(desde: number) {
    const elemento = info.current;
    if (!elemento) return;
    if (reducirMovimiento()) {
      elemento.style.transform = '';
      elemento.style.opacity = '';
      return;
    }
    animarResorte({
      desde,
      hasta: 0,
      config: RESORTES.firme,
      escala: Math.max(Math.abs(desde), 1),
      alCambiar: (x) => {
        elemento.style.transform = `translate3d(${x}px, 0, 0)`;
        elemento.style.opacity = String(1 - Math.min(Math.abs(x) / 160, 0.6));
      },
    });
  }

  const alPresionar = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return; // Con mouse se usan los botones.
    arrastre.current = {
      x: e.clientX,
      y: e.clientY,
      dx: 0,
      activo: true,
      eje: null,
    };
    huboArrastre.current = false;
  };

  const alMover = (e: React.PointerEvent) => {
    const a = arrastre.current;
    if (!a?.activo) return;
    const dx = e.clientX - a.x;
    const dy = e.clientY - a.y;
    if (!a.eje && Math.hypot(dx, dy) > 8)
      a.eje = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (a.eje === 'x' && info.current) {
      huboArrastre.current = true;
      // Sin canción siguiente o anterior, el gesto se resiste.
      const sinDestino = (dx < 0 && !haySiguiente) || (dx > 0 && indice === 0);
      a.dx = sinDestino ? dx * 0.25 : dx;
      info.current.style.transform = `translate3d(${a.dx}px, 0, 0)`;
      info.current.style.opacity = String(
        1 - Math.min(Math.abs(a.dx) / 200, 0.6),
      );
    }
    if (a.eje === 'y') {
      huboArrastre.current = true;
      if (dy < -UMBRAL_ARRIBA) {
        a.activo = false;
        expandir();
      }
    }
  };

  const alSoltar = () => {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a || a.eje !== 'x') return;
    // Si cambia la canción, la nueva entra desde el otro lado (efecto de arriba).
    if (a.dx <= -UMBRAL_LATERAL && haySiguiente) {
      entradaDesde.current = 120;
      siguiente();
    } else if (a.dx >= UMBRAL_LATERAL && indice > 0) {
      entradaDesde.current = -120;
      anterior();
    } else {
      volverAlCentro(a.dx);
    }
  };

  const botonIcono =
    'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-texto transition-[background-color,scale] duration-200 hover:bg-texto/10 active:scale-90 disabled:opacity-40';

  return (
    <div
      ref={barra}
      role="region"
      aria-label="Reproductor"
      // Mientras el reproductor grande está abierto, la barra queda detrás y no se enfoca.
      inert={expandido}
      className="barra-reproductor vidrio fixed inset-x-0 bottom-(--alto-nav) z-30 h-[72px] shadow-reproductor"
    >
      <div className="mx-auto flex h-full max-w-6xl items-center gap-2 px-2 md:gap-3 md:px-6">
        {/* Portada y título: tocar o deslizar hacia arriba abre el reproductor;
            deslizar a los lados cambia de canción. */}
        <button
          ref={info}
          type="button"
          onClick={() => {
            if (huboArrastre.current) return;
            expandir();
          }}
          onPointerDown={alPresionar}
          onPointerMove={alMover}
          onPointerUp={alSoltar}
          onPointerCancel={alSoltar}
          className="flex min-w-0 flex-1 touch-none items-center gap-3 rounded-md p-1 text-left select-none md:max-w-xs"
          aria-label={`Abrir reproductor: ${actual.titulo}, de ${actual.artista.nombre}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={actual.portadaUrl}
            alt=""
            width={48}
            height={48}
            data-portada-mini=""
            className="size-12 shrink-0 rounded-sm shadow-md"
          />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{actual.titulo}</span>
            <span className="flex items-center gap-2 text-texto-secundario">
              {sinPerdida && <InsigniaSinPerdida />}
              <span className="truncate">{actual.artista.nombre}</span>
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1 md:flex-1 md:justify-center md:gap-2">
          {!actual.publicacionId && <BotonGuardar cancion={actual} />}
          <button
            type="button"
            onClick={anterior}
            aria-label="Anterior"
            className={`${botonIcono} max-md:hidden`}
          >
            <IconoAnterior />
          </button>
          <button
            type="button"
            onClick={alternar}
            aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
            aria-busy={cargando}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-texto text-fondo transition-[scale] duration-200 active:scale-90"
          >
            {reproduciendo ? <IconoPausa /> : <IconoPlay />}
          </button>
          <button
            type="button"
            onClick={siguiente}
            disabled={!haySiguiente}
            aria-label="Siguiente"
            className={botonIcono}
          >
            <IconoSiguiente />
          </button>
          <BarraProgreso
            tiempos="derecha"
            className="ml-2 hidden flex-1 lg:flex"
          />
        </div>

        <button
          type="button"
          onClick={expandir}
          className="hidden h-11 items-center gap-2 rounded-full px-4 font-semibold transition-colors duration-200 hover:bg-texto/10 md:inline-flex"
        >
          <IconoSubir />
          Abrir
        </button>
      </div>

      {/* Línea de progreso fina en el borde inferior (decorativa: la barra grande se
          maneja en el reproductor abierto y, en computador, al lado). */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-0.5 bg-texto/15 lg:hidden"
      >
        <div ref={linea} className="h-full origin-left scale-x-0 bg-texto" />
      </div>
    </div>
  );
}
