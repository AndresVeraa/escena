'use client';

import { useEffect, useRef, useState } from 'react';
import { unirClases } from '@/componentes/ui';
import { formatearTiempo, tiempoEnPalabras } from '@/lib/tiempo';
import { useReproductor } from './ReproductorProvider';

type PropsBarraProgreso = {
  /** Muestra los tiempos debajo (expandido) o a la derecha (barra de escritorio). */
  tiempos?: 'debajo' | 'derecha' | 'ninguno';
  className?: string;
};

/**
 * Barra de progreso fina (4 px) que pasa a 8 px mientras se arrastra, con el tiempo
 * más grande (docs/patrones-de-diseno.md, sección 2). Es el equivalente con botón de
 * arrastrar la aguja. Se maneja también con el teclado (flechas, Inicio, Fin).
 * El relleno llega como variable CSS por CSSOM, compatible con la CSP estricta.
 */
export function BarraProgreso({
  tiempos = 'debajo',
  className,
}: PropsBarraProgreso) {
  const { tiempo, duracion, buscar, actual } = useReproductor();
  const control = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const total = Math.max(duracion, 1);
  const valor = Math.min(Math.floor(tiempo), Math.floor(total));

  useEffect(() => {
    control.current?.style.setProperty(
      '--progreso',
      `${(valor / Math.floor(total)) * 100}%`,
    );
  }, [valor, total]);

  const entrada = (
    <input
      ref={control}
      type="range"
      min={0}
      max={Math.floor(total)}
      step={1}
      value={valor}
      onChange={(e) => buscar(Number(e.target.value))}
      onPointerDown={() => setArrastrando(true)}
      onPointerUp={() => setArrastrando(false)}
      onPointerCancel={() => setArrastrando(false)}
      onBlur={() => setArrastrando(false)}
      data-arrastrando={arrastrando ? '' : undefined}
      disabled={!actual}
      aria-label="Posición en la canción"
      aria-valuetext={`${tiempoEnPalabras(tiempo)} de ${tiempoEnPalabras(duracion)}`}
      className="barra-progreso w-full disabled:cursor-default"
    />
  );

  const claseTiempo = unirClases(
    'tabular-nums transition-[color,scale] duration-200 ease-estandar',
    arrastrando ? 'scale-110 text-texto' : 'text-texto-secundario',
  );

  if (tiempos === 'derecha') {
    return (
      <div className={unirClases('flex items-center gap-3', className)}>
        {entrada}
        <span className="shrink-0 tabular-nums text-texto-secundario">
          {formatearTiempo(tiempo)} / {formatearTiempo(duracion)}
        </span>
      </div>
    );
  }

  return (
    <div className={unirClases('flex flex-col', className)}>
      {entrada}
      {tiempos === 'debajo' && (
        <div className="-mt-2 flex justify-between" aria-hidden="true">
          <span className={unirClases(claseTiempo, 'origin-left')}>
            {formatearTiempo(tiempo)}
          </span>
          <span className={unirClases(claseTiempo, 'origin-right')}>
            {formatearTiempo(duracion)}
          </span>
        </div>
      )}
    </div>
  );
}
