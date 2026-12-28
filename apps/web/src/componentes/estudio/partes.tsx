import type { ReactNode } from 'react';
import type { EstadoLanzamiento } from '@escena/tipos';
import { Volver } from '@/componentes/navegacion/Marco';
import {
  IconoAlerta,
  IconoCheck,
  IconoLapiz,
  IconoReloj,
  unirClases,
} from '@/componentes/ui';

/** Página del estudio: título grande, acciones al lado y contenido denso, sin degradado. */
export function PaginaEstudio({
  titulo,
  detalle,
  acciones,
  volver,
  ancho = 'amplio',
  children,
}: {
  titulo: ReactNode;
  detalle?: ReactNode;
  acciones?: ReactNode;
  volver?: string;
  ancho?: 'lectura' | 'amplio';
  children: ReactNode;
}) {
  return (
    <main
      id="contenido"
      tabIndex={-1}
      className={unirClases(
        'mx-auto flex w-full flex-col gap-8 px-4 pt-5 pb-12 outline-none md:px-6 md:pt-8',
        ancho === 'lectura' ? 'max-w-3xl' : 'max-w-6xl',
      )}
    >
      <div className="flex flex-col gap-2">
        {volver && <Volver href={volver} />}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="min-w-0 text-h2 break-words md:text-h1">{titulo}</h1>
          {acciones && (
            <div className="flex flex-wrap items-center gap-3">{acciones}</div>
          )}
        </div>
        {detalle && <div className="text-texto-secundario">{detalle}</div>}
      </div>
      {children}
    </main>
  );
}

/** Bloque del estudio con borde fino. */
export function Panel({
  titulo,
  detalle,
  accion,
  children,
  className,
}: {
  titulo?: string;
  detalle?: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={unirClases(
        'flex min-w-0 flex-col gap-5 rounded-lg border border-borde bg-superficie p-4 md:p-6',
        className,
      )}
    >
      {titulo && (
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h3">{titulo}</h2>
            {accion}
          </div>
          {detalle && <p className="text-texto-secundario">{detalle}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

const ESTADOS = {
  borrador: {
    texto: 'Borrador',
    clase: 'text-accion',
    Icono: IconoLapiz,
  },
  programado: { texto: 'Programado', clase: 'text-texto', Icono: IconoReloj },
  publicado: { texto: 'Publicado', clase: 'text-exito', Icono: IconoCheck },
} as const;

/** Estado con ícono y palabra: nunca solo color. */
export function EstadoMusica({ estado }: { estado: EstadoLanzamiento }) {
  const { texto, clase, Icono } = ESTADOS[estado];
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap ${clase}`}
    >
      <Icono className="size-4" />
      {texto}
    </span>
  );
}

/** Aviso que no impide seguir. */
export function Nota({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-accion/60 bg-accion/10 p-4">
      <IconoAlerta className="mt-0.5 size-5 shrink-0 text-accion" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">{children}</div>
    </div>
  );
}

/** Pestañas que son páginas (o vistas de la misma dirección). */
export const CLASE_PESTANA =
  'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 border-b-2 border-transparent px-1 font-semibold text-texto-secundario transition-colors duration-200 hover:text-texto aria-[current=page]:border-accion aria-[current=page]:text-texto';

const miles = new Intl.NumberFormat('es-CO');
export const numero = (n: number) => miles.format(n);
