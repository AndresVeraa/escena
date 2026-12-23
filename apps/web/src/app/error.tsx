'use client';

import { Boton, Logo } from '@/componentes/ui';

/** Cuando una página no puede cargar (por ejemplo, la API no responde). Sin detalles técnicos. */
export default function ErrorDePagina({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo />
      <h1 className="text-h1">No pudimos cargar esta página</h1>
      <p className="text-texto-secundario">
        El problema es de nuestro lado. Espera un momento e inténtalo otra vez.
      </p>
      <Boton onClick={() => retry()}>Reintentar</Boton>
    </main>
  );
}
