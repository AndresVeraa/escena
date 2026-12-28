'use client';

import { useEffect, useRef, useState } from 'react';
import { useReproductor } from '@/componentes/reproductor/ReproductorProvider';
import { IconoPausa, IconoPlay, unirClases } from '@/componentes/ui';
import { formatearTiempo, tiempoEnPalabras } from '@/lib/tiempo';

const EMPEZO = 'escena:muestra';

/** Dibujo del volumen. Los tamaños van en atributos SVG, que la CSP permite. */
export function Onda({
  picos,
  avance = 0,
  className,
}: {
  picos: number[];
  /** De 0 a 1: lo que ya sonó va en amarillo. */
  avance?: number;
  className?: string;
}) {
  if (picos.length === 0) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${picos.length * 3} 40`}
      preserveAspectRatio="none"
      className={unirClases('h-11 w-full', className)}
    >
      {picos.map((p, i) => {
        const alto = Math.max(2, p * 38);
        return (
          <rect
            key={i}
            x={i * 3}
            y={(40 - alto) / 2}
            width="2"
            height={alto}
            className={
              i / picos.length < avance ? 'fill-accion' : 'fill-texto/40'
            }
          />
        );
      })}
    </svg>
  );
}

/**
 * Reproductor pequeño del estudio (beats, borradores, notas de voz). Es aparte del de
 * escuchar: suena uno solo a la vez y no entra a la cola.
 */
export function MuestraAudio({
  url,
  nombre,
  duracion: conocida,
  picos = [],
  alPedirOtra,
}: {
  url: string;
  nombre: string;
  /** En segundos. 0 si no se sabe: se lee del audio al empezar. */
  duracion: number;
  picos?: number[];
  /** La dirección venció: hay que traerla de nuevo. */
  alPedirOtra?: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const { reproduciendo, alternar } = useReproductor();
  const [sonando, setSonando] = useState(false);
  const [tiempo, setTiempo] = useState(0);
  const [error, setError] = useState(false);
  const [leida, setLeida] = useState(0);
  const duracion = conocida || leida;

  // Cuando empieza otra muestra, esta se detiene.
  useEffect(() => {
    const parar = (e: Event) => {
      if ((e as CustomEvent).detail !== audio.current) audio.current?.pause();
    };
    window.addEventListener(EMPEZO, parar);
    return () => window.removeEventListener(EMPEZO, parar);
  }, []);
  useEffect(() => {
    if (reproduciendo) audio.current?.pause();
  }, [reproduciendo]);

  function tocar() {
    const el = audio.current;
    if (!el) return;
    if (sonando) return el.pause();
    if (reproduciendo) alternar();
    window.dispatchEvent(new CustomEvent(EMPEZO, { detail: el }));
    setError(false);
    void el.play().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setError(true);
      alPedirOtra?.();
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={tocar}
          aria-label={`${sonando ? 'Pausar' : 'Reproducir'} ${nombre}, ${tiempoEnPalabras(duracion)}`}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-texto text-fondo transition-[scale] duration-200 active:scale-90"
        >
          {sonando ? <IconoPausa /> : <IconoPlay />}
        </button>
        <div className="relative min-w-0 flex-1">
          <Onda picos={picos} avance={duracion > 0 ? tiempo / duracion : 0} />
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duracion))}
            value={Math.floor(tiempo)}
            aria-label={`Avance de ${nombre}`}
            aria-valuetext={`${tiempoEnPalabras(tiempo)} de ${tiempoEnPalabras(duracion)}`}
            onChange={(e) => {
              const el = audio.current;
              if (!el) return;
              el.currentTime = Number(e.target.value);
              setTiempo(el.currentTime);
            }}
            className={
              picos.length > 0
                ? // La onda es la barra: el control queda encima, invisible, con foco visible.
                  'absolute inset-0 size-full cursor-pointer opacity-0 focus-visible:opacity-40'
                : 'h-11 w-full cursor-pointer accent-accion'
            }
          />
        </div>
        <span
          aria-hidden="true"
          className="shrink-0 text-texto-secundario tabular-nums"
        >
          {formatearTiempo(sonando || tiempo > 0 ? tiempo : duracion)}
        </span>
      </div>
      {error && (
        <p role="alert" className="text-error">
          No pudimos reproducirlo. Tócalo otra vez.
        </p>
      )}
      <audio
        ref={audio}
        src={url}
        preload="none"
        onLoadedMetadata={(e) =>
          setLeida(
            Number.isFinite(e.currentTarget.duration)
              ? e.currentTarget.duration
              : 0,
          )
        }
        onPlay={() => setSonando(true)}
        onPause={() => setSonando(false)}
        onTimeUpdate={(e) => setTiempo(e.currentTarget.currentTime)}
        onEnded={() => setTiempo(0)}
      />
    </div>
  );
}
