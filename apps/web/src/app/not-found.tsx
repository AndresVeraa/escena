import Link from 'next/link';
import { Logo } from '@/componentes/ui';

export default function NoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo tamano="md" />
      <h1 className="text-h1">No encontramos esta página</h1>
      <p className="text-texto-secundario">
        Puede que el enlace esté mal escrito o que el artista todavía no tenga
        su página en Escena.
      </p>
      <Link
        href="/"
        className="inline-flex h-12 items-center rounded-md border-[1.5px] border-borde bg-superficie px-5 text-boton hover:bg-texto/12"
      >
        Ir al inicio
      </Link>
    </main>
  );
}
