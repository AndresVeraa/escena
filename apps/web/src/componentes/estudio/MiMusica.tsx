'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ESTADOS_LANZAMIENTO,
  NOMBRES_TIPO_LANZAMIENTO,
  type BeatPropio,
  type EstadoLanzamiento,
  type ResumenLanzamiento,
} from '@escena/tipos';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { CLASE_CHIP, CLASE_ENLACE_SUAVE, IconoOnda } from '@/componentes/ui';
import { EstadoMusica, numero } from './partes';

const NOMBRE_FILTRO: Record<EstadoLanzamiento | 'todos', string> = {
  todos: 'Todos',
  borrador: 'Borradores',
  programado: 'Programados',
  publicado: 'Publicados',
};

type Fila = {
  id: string;
  href: string;
  titulo: string;
  tipo: string;
  estado: EstadoLanzamiento;
  portadaUrl: string | null;
  fecha: string | null;
  escuchas: number | null;
  aviso: string | null;
};

const dia = (iso: string) => iso.split('-').reverse().join('/');

/** Todo lo propio en una lista: lanzamientos y beats, con su estado. */
export function MiMusica({
  lanzamientos,
  beats,
  sets,
}: {
  lanzamientos: ResumenLanzamiento[];
  beats: BeatPropio[];
  sets: number;
}) {
  const [filtro, setFiltro] = useState<EstadoLanzamiento | 'todos'>('todos');
  const filas: Fila[] = [
    ...lanzamientos.map((l) => ({
      id: l.id,
      href: `/estudio/musica/${l.id}`,
      titulo: l.titulo,
      tipo: `${NOMBRES_TIPO_LANZAMIENTO[l.tipo]} · ${l.canciones} ${l.canciones === 1 ? 'canción' : 'canciones'}`,
      estado: l.estado,
      portadaUrl: l.portadaUrl,
      fecha: l.fecha,
      escuchas: l.escuchas,
      aviso:
        l.listas < l.canciones ? `${l.listas} de ${l.canciones} listas` : null,
    })),
    ...beats.map((b) => ({
      id: b.id,
      href: '/estudio/beats/mios',
      titulo: b.titulo,
      tipo: 'Beat',
      estado: b.publicado ? ('publicado' as const) : ('borrador' as const),
      portadaUrl: null,
      fecha: null,
      escuchas: null,
      aviso: null,
    })),
  ];
  const vistas = filas.filter((f) => filtro === 'todos' || f.estado === filtro);

  if (filas.length === 0)
    return (
      <Vacio titulo="Aquí va a estar tu música.">
        <p className="text-texto-secundario">
          {sets > 0 ? 'Tus sets están en la pestaña Sets. ' : ''}
          Sube una canción en unos minutos: nosotros leemos el título, la
          portada y el BPM del archivo.
        </p>
        <Link href="/estudio/subir" className={CLASE_ENLACE_SUAVE}>
          Subir mi primera canción
        </Link>
      </Vacio>
    );

  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label="Filtrar por estado"
        className="carrusel -mx-4 flex gap-2 overflow-x-auto px-4 py-1"
      >
        {(['todos', ...ESTADOS_LANZAMIENTO] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filtro === f}
            onClick={() => setFiltro(f)}
            className={CLASE_CHIP}
          >
            {NOMBRE_FILTRO[f]}
          </button>
        ))}
      </div>
      {vistas.length === 0 ? (
        <Vacio titulo="No hay nada con este estado." />
      ) : (
        <ul className="divide-y divide-borde rounded-lg border border-borde bg-superficie">
          {vistas.map((f) => (
            <li key={f.id}>
              <Link
                href={f.href}
                className="flex min-h-20 items-center gap-4 p-3 transition-colors duration-200 hover:bg-texto/6 md:px-4"
              >
                {f.portadaUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={f.portadaUrl}
                    alt=""
                    width={56}
                    height={56}
                    className="size-14 shrink-0 rounded-sm object-cover"
                  />
                ) : (
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-sm bg-texto/10">
                    <IconoOnda className="size-6" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {f.titulo}
                  </span>
                  <span className="block truncate text-texto-secundario">
                    {f.tipo}
                    {f.aviso && ` · ${f.aviso}`}
                  </span>
                  <span className="md:hidden">
                    <EstadoMusica estado={f.estado} />
                  </span>
                </span>
                <span className="hidden w-32 md:block">
                  <EstadoMusica estado={f.estado} />
                </span>
                <span className="hidden w-28 text-texto-secundario tabular-nums xl:block">
                  {f.fecha && dia(f.fecha)}
                </span>
                <span className="hidden w-32 text-right tabular-nums md:block">
                  {f.escuchas !== null && (
                    <>
                      {numero(f.escuchas)}{' '}
                      <span className="text-texto-secundario">
                        {f.escuchas === 1 ? 'escucha' : 'escuchas'}
                      </span>
                    </>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
