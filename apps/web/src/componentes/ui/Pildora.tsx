import type { HTMLAttributes } from 'react';
import { unirClases } from './unir-clases';

type PropsPildora = HTMLAttributes<HTMLSpanElement> & {
  /** "neutra": superficie normal. "destacada": borde y texto amarillos (ej. lanzamiento en Cúcuta). */
  variante?: 'neutra' | 'destacada';
};

const estilos = {
  neutra: 'border-borde bg-superficie text-texto',
  destacada: 'border-accion/70 bg-accion/10 text-accion',
} as const;

/** Píldora informativa. No es un botón: si necesitas una acción, usa Boton. */
export function Pildora({
  variante = 'neutra',
  className,
  ...resto
}: PropsPildora) {
  return (
    <span
      className={unirClases(
        'inline-flex items-center justify-center rounded-full border px-4 py-2 text-center text-cuerpo font-semibold',
        estilos[variante],
        className,
      )}
      {...resto}
    />
  );
}
