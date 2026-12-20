import Link from 'next/link';
import { FormularioListaEspera } from '@/componentes/muy-pronto/FormularioListaEspera';
import { Logo, Pildora } from '@/componentes/ui';

export default function MuyPronto() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      {/* Degradado atmosférico y, encima, el velo oscuro del 55% detrás de todo el texto. */}
      <div
        aria-hidden="true"
        className="fondo-atmosferico absolute inset-0 -z-20"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-fondo/55" />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-8 px-4 py-12 text-center md:px-8">
        <Logo tamano="lg" />

        <div className="flex flex-col gap-3">
          <h1 className="text-display md:text-[3.5rem] md:leading-[1.1]">
            Muy pronto
          </h1>
          <p className="text-h3 md:text-h2">
            La casa de la música independiente.
          </p>
          <p className="text-texto-secundario">
            Sin anuncios, y tu feed sin algoritmos.
          </p>
        </div>

        <Pildora variante="destacada">
          Lanzamiento en Cúcuta y Norte de Santander · Solo artistas fundadores
          por ahora
        </Pildora>

        <div className="w-full text-left">
          <FormularioListaEspera />
        </div>
      </main>

      <footer className="flex flex-col items-center gap-1 px-4 pb-8 text-center text-texto-secundario md:flex-row md:justify-center md:gap-3">
        <span>Escena · Música independiente · Cúcuta, Colombia</span>
        <span aria-hidden="true" className="hidden md:inline">
          ·
        </span>
        <Link
          href="/privacidad"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Política de privacidad
        </Link>
      </footer>
    </div>
  );
}
