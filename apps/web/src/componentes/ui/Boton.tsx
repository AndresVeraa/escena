'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { unirClases } from './unir-clases';

type PropsBoton = ButtonHTMLAttributes<HTMLButtonElement> & {
  /**
   * "principal": amarillo, una sola vez por pantalla. "secundario": con borde, en
   * formularios. "suave": sin borde, para las acciones sobre el estilo inmersivo.
   */
  variante?: 'principal' | 'secundario' | 'suave';
  /** Ícono opcional a la izquierda. Las acciones importantes llevan ícono y palabra. */
  icono?: ReactNode;
  /** Ocupa todo el ancho disponible. */
  ancho?: 'auto' | 'completo';
};

const estilos = {
  principal:
    'h-[52px] px-6 rounded-full bg-accion text-sobre-accion hover:brightness-110 active:brightness-95',
  secundario:
    'h-12 px-5 rounded-md border-[1.5px] border-borde bg-superficie text-texto hover:bg-texto/12',
  suave:
    'h-12 px-5 rounded-full bg-superficie text-texto hover:bg-texto/14 active:scale-[0.97]',
} as const;

/**
 * Botón de Escena.
 * Para desactivarlo sin sacarlo del orden del teclado, usa aria-disabled="true"
 * (y explica al lado qué falta); el botón ignora los clics mientras tanto.
 */
export function Boton({
  variante = 'principal',
  icono,
  ancho = 'auto',
  className,
  children,
  type = 'button',
  onClick,
  ...resto
}: PropsBoton) {
  const desactivado =
    resto['aria-disabled'] === true || resto['aria-disabled'] === 'true';
  return (
    <button
      type={type}
      className={unirClases(
        'inline-flex min-w-11 items-center justify-center gap-2 text-boton',
        'transition-[filter,background-color,opacity,scale] duration-200 ease-estandar',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:brightness-100',
        estilos[variante],
        ancho === 'completo' && 'w-full',
        className,
      )}
      onClick={(evento) => {
        if (desactivado) {
          evento.preventDefault();
          return;
        }
        onClick?.(evento);
      }}
      {...resto}
    >
      {icono && (
        <span
          aria-hidden="true"
          className="inline-flex size-5 items-center justify-center"
        >
          {icono}
        </span>
      )}
      {children}
    </button>
  );
}
