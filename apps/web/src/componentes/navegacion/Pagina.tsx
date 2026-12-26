import type { ReactNode } from 'react';
import { unirClases } from '@/componentes/ui';
import { FondoArtista } from './FondoArtista';

/** Contenido de una página: fondo con degradado y ancho máximo. */
export function Pagina({
  children,
  colores,
  ancho = 'amplio',
}: {
  children: ReactNode;
  colores?: { primario: string; secundario: string };
  ancho?: 'lectura' | 'amplio';
}) {
  return (
    <div className="relative isolate flex-1">
      <FondoArtista colores={colores} />
      <main
        id="contenido"
        tabIndex={-1}
        className={unirClases(
          'mx-auto flex w-full flex-col gap-10 px-4 pt-6 pb-12 outline-none md:px-6 md:pt-10',
          ancho === 'lectura' ? 'max-w-2xl' : 'max-w-6xl',
        )}
      >
        {children}
      </main>
    </div>
  );
}

/** Título de página, con una línea de apoyo. */
export function TituloPagina({
  children,
  detalle,
}: {
  children: ReactNode;
  detalle?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-h1 break-words">{children}</h1>
      {detalle && <p className="text-texto-secundario">{detalle}</p>}
    </div>
  );
}

/** Cuando no hay nada que mostrar: qué pasa y qué hacer. */
export function Vacio({
  titulo,
  children,
}: {
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-4 py-6">
      <p className="text-h3">{titulo}</p>
      {children}
    </div>
  );
}
