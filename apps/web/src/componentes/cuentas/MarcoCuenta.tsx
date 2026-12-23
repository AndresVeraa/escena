import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconoAtras, Logo, unirClases } from '@/componentes/ui';

type PropsMarco = {
  /** A dónde lleva "Volver". Sin él no hay botón (el acudiente llega desde un correo). */
  volver?: string;
  ancho?: 'formulario' | 'amplio';
  children: ReactNode;
};

/** Marco de las pantallas de cuenta: barra con Volver y logo, y el fondo atmosférico. */
export function MarcoCuenta({
  volver,
  ancho = 'formulario',
  children,
}: PropsMarco) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <div
        aria-hidden="true"
        className="fondo-atmosferico absolute inset-x-0 top-0 -z-20 h-[36rem] max-h-full mask-b-from-20%"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-fondo/55" />
      <header className="grid h-16 grid-cols-[1fr_auto_1fr] items-center px-4 md:px-6">
        {volver ? (
          <Link
            href={volver}
            className="inline-flex min-h-11 items-center gap-2 justify-self-start font-semibold"
          >
            <IconoAtras />
            Volver
          </Link>
        ) : (
          <span />
        )}
        <Logo tamano="sm" />
        <span />
      </header>
      <main
        className={unirClases(
          'mx-auto flex w-full flex-1 flex-col gap-6 px-4 pt-6 pb-28',
          ancho === 'formulario' ? 'max-w-lg md:pt-12' : 'max-w-2xl md:pt-10',
        )}
      >
        {children}
      </main>
    </div>
  );
}
