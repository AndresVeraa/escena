'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { nombreTonalidad, type Beat } from '@escena/tipos';
import { Reportar } from '@/componentes/social/Reportar';
import {
  Avatar,
  CLASE_BOTON_ICONO,
  CLASE_ENLACE_SUAVE,
  IconoBandera,
  IconoCandado,
  IconoExterno,
  IconoMensaje,
} from '@/componentes/ui';
import { MuestraAudio } from './MuestraAudio';

export const datosBeat = (b: Beat) =>
  [
    b.bpm && `${b.bpm} BPM`,
    b.tonalidad && nombreTonalidad(b.tonalidad),
    b.genero,
  ]
    .filter(Boolean)
    .join(' · ');

/** Un beat del catálogo: oírlo, ver sus datos y hablar con quien lo hizo. */
export function TarjetaBeat({
  beat: b,
  acciones,
  sinCreador = false,
}: {
  beat: Beat;
  /** En "Mis beats" se cambian los botones. */
  acciones?: ReactNode;
  sinCreador?: boolean;
}) {
  const [reportando, setReportando] = useState(false);
  return (
    <article
      aria-label={`Beat ${b.titulo}`}
      className="flex h-full flex-col gap-4 rounded-lg border border-borde bg-superficie p-4"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-h3">{b.titulo}</h3>
          <p className="text-texto-secundario">{datosBeat(b) || 'Sin datos'}</p>
        </div>
        {!acciones && !b.mio && (
          <button
            type="button"
            aria-label={`Reportar ${b.titulo}`}
            onClick={() => setReportando(true)}
            className={`-mt-1 -mr-2 text-texto-secundario ${CLASE_BOTON_ICONO}`}
          >
            <IconoBandera />
          </button>
        )}
      </div>
      {b.audioUrl && (
        <MuestraAudio
          url={b.audioUrl}
          nombre={b.titulo}
          duracion={b.duracionSegundos}
          picos={b.picos}
        />
      )}
      {b.protegida && (
        <p className="flex items-center gap-2 text-texto-secundario">
          <IconoCandado className="size-4 shrink-0" />
          Muestra protegida con marca de voz
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
        {!sinCreador && !acciones && (
          <Link
            href={`/estudio/creadores/${b.creador.slug}`}
            className="flex min-h-11 min-w-0 items-center gap-2 rounded-md font-semibold hover:underline"
          >
            <Avatar
              nombre={b.creador.nombre}
              colores={b.creador.colores}
              fotoUrl={b.creador.fotoUrl}
              tamano="sm"
            />
            <span className="truncate">{b.creador.nombre}</span>
          </Link>
        )}
        {acciones ??
          (b.mio ? (
            <Link href="/estudio/beats/mios" className={CLASE_ENLACE_SUAVE}>
              Es tuyo: editar
            </Link>
          ) : b.licenciarUrl ? (
            <a
              href={b.licenciarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={CLASE_ENLACE_SUAVE}
            >
              Licenciar
              <IconoExterno />
              <span className="sr-only">
                {' '}
                {b.titulo} en la tienda de {b.creador.nombre} (se abre en otra
                pestaña)
              </span>
            </a>
          ) : (
            <Link
              href={`/estudio/mensajes/escribir/${b.creador.id}`}
              className={CLASE_ENLACE_SUAVE}
            >
              <IconoMensaje />
              Escribirle
              <span className="sr-only"> a {b.creador.nombre}</span>
            </Link>
          ))}
      </div>
      {reportando && (
        <Reportar
          objeto={{ tipo: 'beat', id: b.id }}
          alCerrar={() => setReportando(false)}
        />
      )}
    </article>
  );
}
