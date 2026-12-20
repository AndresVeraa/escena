'use client';

import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { unirClases } from '@/componentes/ui';

type Pestana = { id: string; titulo: string; contenido: ReactNode };

/**
 * Pestañas accesibles (patrón WAI-ARIA): flechas izquierda/derecha, Inicio y Fin
 * mueven entre pestañas; Tab entra al contenido.
 */
export function PestanasPerfil({
  pestanas,
  etiqueta,
}: {
  pestanas: Pestana[];
  etiqueta: string;
}) {
  const base = useId();
  const [activa, setActiva] = useState(0);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);

  function alTeclear(evento: KeyboardEvent) {
    const ultimo = pestanas.length - 1;
    const destino =
      evento.key === 'ArrowRight'
        ? activa === ultimo
          ? 0
          : activa + 1
        : evento.key === 'ArrowLeft'
          ? activa === 0
            ? ultimo
            : activa - 1
          : evento.key === 'Home'
            ? 0
            : evento.key === 'End'
              ? ultimo
              : null;
    if (destino === null) return;
    evento.preventDefault();
    setActiva(destino);
    botones.current[destino]?.focus();
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label={etiqueta}
        className="flex gap-2 overflow-x-auto"
        onKeyDown={alTeclear}
      >
        {pestanas.map((p, i) => (
          <button
            key={p.id}
            ref={(el) => {
              botones.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-pestana-${p.id}`}
            aria-selected={i === activa}
            aria-controls={`${base}-panel-${p.id}`}
            tabIndex={i === activa ? 0 : -1}
            onClick={() => setActiva(i)}
            className={unirClases(
              'h-11 shrink-0 rounded-full px-5 text-boton',
              i === activa
                ? 'bg-accion text-sobre-accion'
                : 'border border-borde bg-superficie text-texto hover:bg-texto/12',
            )}
          >
            {p.titulo}
          </button>
        ))}
      </div>
      {pestanas.map((p, i) => (
        <div
          key={p.id}
          role="tabpanel"
          id={`${base}-panel-${p.id}`}
          aria-labelledby={`${base}-pestana-${p.id}`}
          hidden={i !== activa}
          tabIndex={0}
          className="rounded-lg"
        >
          {p.contenido}
        </div>
      ))}
    </div>
  );
}
