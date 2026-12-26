import Link from 'next/link';
import { useId, type ReactNode } from 'react';

/** Sección con título a la izquierda y, si hay más, "Ver todo" a la derecha. */
export function Seccion({
  titulo,
  verTodo,
  children,
  id,
}: {
  titulo: string;
  verTodo?: string;
  children: ReactNode;
  /** Para enlazarla desde otra parte de la página. */
  id?: string;
}) {
  const idTitulo = useId();
  return (
    <section
      id={id}
      aria-labelledby={idTitulo}
      className="flex min-w-0 scroll-mt-20 flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id={idTitulo} className="text-h3 md:text-h2">
          {titulo}
        </h2>
        {verTodo && (
          <Link
            href={verTodo}
            className="inline-flex min-h-11 shrink-0 items-center font-semibold text-texto-secundario hover:text-texto"
          >
            Ver todo
            <span className="sr-only">: {titulo}</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
