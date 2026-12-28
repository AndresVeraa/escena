'use client';

import { useEffect } from 'react';
import type { SetDj } from '@escena/tipos';
import { useReproductor } from '@/componentes/reproductor/ReproductorProvider';
import { IconoExterno, IconoPausa, IconoPlay } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { formatearTiempo } from '@/lib/tiempo';

/** Cuenta una visita al perfil. La API la suma una vez al día y nunca guarda quién fue. */
export function ContarVisita({ id }: { id: string }) {
  useEffect(() => {
    void llamarApi('POST', `/comunidad/${id}/visita`);
  }, [id]);
  return null;
}

/** Sets de DJ: los propios suenan aquí y se salta de canción; los demás se abren afuera. */
export function Sets({ sets }: { sets: SetDj[] }) {
  const {
    actual,
    reproduciendo,
    tiempo,
    tocarDeLista,
    buscar,
    alternar,
    reproducir,
  } = useReproductor();
  return (
    <ul className="flex flex-col gap-4">
      {sets.map((s) => {
        const { audio } = s;
        if (!audio) {
          return (
            s.enlace && (
              <li
                key={s.id}
                className="flex flex-wrap items-center gap-3 rounded-lg bg-superficie p-4"
              >
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block font-semibold break-words">
                    {s.titulo}
                  </span>
                  <span className="text-texto-secundario">
                    En {new URL(s.enlace).hostname.replace(/^www\./, '')}
                  </span>
                </span>
                <a
                  href={s.enlace}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-superficie px-4 font-semibold hover:bg-texto/14"
                >
                  Escuchar en su plataforma
                  <IconoExterno />
                  <span className="sr-only"> (se abre en otra pestaña)</span>
                </a>
              </li>
            )
          );
        }
        const esEste = actual?.id === audio.id;
        const sonando = esEste && reproduciendo;
        const pista = esEste
          ? s.pistas.findLastIndex((p) => p.desde <= tiempo)
          : -1;
        const saltar = (segundos: number) => {
          if (!esEste) return reproducir([audio], 0, segundos);
          buscar(segundos);
          if (!reproduciendo) alternar();
        };
        return (
          <li
            key={s.id}
            className="flex flex-col gap-3 rounded-lg bg-superficie p-4"
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => tocarDeLista([audio], audio.id)}
                aria-label={`${sonando ? 'Pausar' : 'Reproducir'} set ${s.titulo}`}
                className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-texto text-fondo transition-[scale] duration-200 active:scale-90"
              >
                {sonando ? <IconoPausa /> : <IconoPlay />}
              </button>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words">
                  {s.titulo}
                </span>
                <span className="text-texto-secundario">
                  Set con música propia ·{' '}
                  {formatearTiempo(audio.duracionSegundos)}
                </span>
              </span>
            </div>
            <details>
              <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold">
                Lista de canciones ({s.pistas.length})
              </summary>
              <ol>
                {s.pistas.map((p, i) => (
                  <li key={p.desde}>
                    <button
                      type="button"
                      onClick={() => saltar(p.desde)}
                      aria-current={i === pista ? 'true' : undefined}
                      className="flex min-h-12 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-texto/6 aria-[current=true]:text-accion"
                    >
                      <span className="w-16 shrink-0 text-texto-secundario tabular-nums">
                        {formatearTiempo(p.desde)}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-semibold">{p.titulo}</span> ·{' '}
                        {p.artista}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
