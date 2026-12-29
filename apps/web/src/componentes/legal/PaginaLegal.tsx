import Link from 'next/link';
import type { ReactNode } from 'react';

/** Marco de los textos legales: "Volver" a la izquierda y el título al centro. */
export function PaginaLegal({
  corto,
  children,
}: {
  /** Para la barra de arriba. */
  corto: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="vidrio sticky top-(--alto-prueba) z-10 grid h-16 grid-cols-[1fr_auto_1fr] items-center border-b border-borde bg-fondo/80 px-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 font-semibold justify-self-start"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Volver
        </Link>
        <span className="font-display font-semibold">{corto}</span>
        <span />
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10 md:px-8">
        {children}
      </main>
    </div>
  );
}
