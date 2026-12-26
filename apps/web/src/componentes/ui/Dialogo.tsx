'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CLASE_BOTON_ICONO } from './clases';
import { IconoCerrar } from './iconos';

/**
 * Hoja inferior en celular y diálogo centrado en pantallas grandes. Se monta al abrirse
 * y se desmonta al cerrarse. Con <dialog>, el foco queda adentro y al cerrar vuelve al
 * botón que lo abrió. Se cierra con "Cerrar", con Esc o tocando afuera.
 */
export function Dialogo({
  titulo,
  alCerrar,
  children,
}: {
  titulo: string;
  alCerrar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialogo = ref.current;
    const origen = document.activeElement;
    if (dialogo && !dialogo.open) dialogo.showModal();
    return () => {
      dialogo?.close();
      if (origen instanceof HTMLElement) origen.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        alCerrar();
      }}
      onClick={(e) => {
        // El toque cayó en el fondo, no en el contenido.
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          const adentro =
            e.clientX >= r.left &&
            e.clientX <= r.right &&
            e.clientY >= r.top &&
            e.clientY <= r.bottom;
          if (!adentro) alCerrar();
        }
      }}
      className="hoja shadow-md"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={id} className="min-w-0 text-h3 break-words">
          {titulo}
        </h2>
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar"
          className={CLASE_BOTON_ICONO}
        >
          <IconoCerrar />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** Una opción de menú con ícono y palabra. Con `href` es un enlace. */
export function OpcionMenu({
  icono,
  children,
  href,
  onClick,
  destacada,
}: {
  icono: ReactNode;
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  /** Quitar o borrar. */
  destacada?: boolean;
}) {
  const clase = `flex min-h-12 w-full items-center gap-3 rounded-md px-2 text-left font-semibold transition-colors duration-200 hover:bg-texto/6 ${destacada ? 'text-reaccion' : ''}`;
  return (
    <li>
      {href ? (
        <Link href={href} onClick={onClick} className={clase}>
          {icono}
          {children}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={clase}>
          {icono}
          {children}
        </button>
      )}
    </li>
  );
}
