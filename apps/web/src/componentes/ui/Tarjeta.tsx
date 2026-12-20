import type { HTMLAttributes } from 'react';
import { unirClases } from './unir-clases';

/** Tarjeta semitransparente, sin blur (el blur es solo para barras de navegación y reproductor). */
export function Tarjeta({
  className,
  ...resto
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={unirClases(
        'rounded-lg border border-borde bg-superficie p-6 shadow-md',
        className,
      )}
      {...resto}
    />
  );
}
