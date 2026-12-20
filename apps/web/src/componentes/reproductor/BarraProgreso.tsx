'use client';

import { unirClases } from '@/componentes/ui';
import { formatearTiempo, tiempoEnPalabras } from '@/lib/tiempo';
import { useReproductor } from './ReproductorProvider';

type PropsBarraProgreso = {
  /** Muestra los tiempos debajo (expandido) o a la derecha (barra de escritorio). */
  tiempos?: 'debajo' | 'derecha' | 'ninguno';
  className?: string;
};

/**
 * Barra de progreso: es el equivalente con botón de arrastrar la aguja.
 * Se maneja también con el teclado (flechas, Inicio, Fin).
 */
export function BarraProgreso({
  tiempos = 'debajo',
  className,
}: PropsBarraProgreso) {
  const { tiempo, duracion, buscar, actual } = useReproductor();
  const total = Math.max(duracion, 1);

  const control = (
    <input
      type="range"
      min={0}
      max={Math.floor(total)}
      step={1}
      value={Math.min(Math.floor(tiempo), Math.floor(total))}
      onChange={(e) => buscar(Number(e.target.value))}
      disabled={!actual}
      aria-label="Posición en la canción"
      aria-valuetext={`${tiempoEnPalabras(tiempo)} de ${tiempoEnPalabras(duracion)}`}
      className="h-11 w-full cursor-pointer accent-accion disabled:cursor-default"
    />
  );

  if (tiempos === 'derecha') {
    return (
      <div className={unirClases('flex items-center gap-3', className)}>
        {control}
        <span className="shrink-0 tabular-nums text-texto-secundario">
          {formatearTiempo(tiempo)} / {formatearTiempo(duracion)}
        </span>
      </div>
    );
  }

  return (
    <div className={unirClases('flex flex-col', className)}>
      {control}
      {tiempos === 'debajo' && (
        <div
          className="flex justify-between tabular-nums text-texto-secundario"
          aria-hidden="true"
        >
          <span>{formatearTiempo(tiempo)}</span>
          <span>{formatearTiempo(duracion)}</span>
        </div>
      )}
    </div>
  );
}
