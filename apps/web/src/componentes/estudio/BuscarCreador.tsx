'use client';

import { useEffect, useId, useState } from 'react';
import {
  creadoresEncontradosSchema,
  NOMBRES_ROL_CREADOR,
  type CreadorEncontrado,
} from '@escena/tipos';
import { Avatar, Campo } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';

/**
 * Campo para encontrar a un creador de Escena por su nombre o su @. Los resultados son
 * botones debajo del campo: se recorren con Tab, sin atajos que haya que aprender.
 */
export function BuscarCreador({
  etiqueta,
  ayuda,
  valor,
  alEscribir,
  alElegir,
  error,
}: {
  etiqueta: string;
  ayuda?: string;
  valor: string;
  alEscribir: (texto: string) => void;
  alElegir: (creador: CreadorEncontrado) => void;
  error?: string;
}) {
  const id = useId();
  const [hallados, setHallados] = useState<{
    de: string;
    lista: CreadorEncontrado[];
  } | null>(null);
  const q = valor.trim().replace(/^@/, '');

  useEffect(() => {
    if (q.length < 2) return;
    let vigente = true;
    const t = setTimeout(() => {
      void llamarApi('GET', `/estudio/creadores?q=${encodeURIComponent(q)}`, {
        esquema: creadoresEncontradosSchema,
      }).then((r) => {
        if (vigente && r.ok) setHallados({ de: q, lista: r.datos });
      });
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [q]);

  const lista = hallados?.de === q && q.length >= 2 ? hallados.lista : null;
  return (
    <div className="flex flex-col gap-2">
      <Campo
        etiqueta={etiqueta}
        ayuda={ayuda}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={80}
        value={valor}
        onChange={(e) => alEscribir(e.target.value)}
        error={error}
        aria-controls={id}
      />
      <p role="status" className="sr-only">
        {lista &&
          (lista.length === 1
            ? '1 creador encontrado'
            : `${lista.length} creadores encontrados`)}
      </p>
      <ul id={id} className="flex flex-col">
        {lista?.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => alElegir(c)}
              className="flex min-h-14 w-full items-center gap-3 rounded-md px-2 text-left transition-colors duration-200 hover:bg-texto/6"
            >
              <Avatar
                nombre={c.nombre}
                colores={c.colores}
                fotoUrl={c.fotoUrl}
                tamano="sm"
              />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{c.nombre}</span>
                <span className="block truncate text-texto-secundario">
                  @{c.slug} ·{' '}
                  {c.roles.map((r) => NOMBRES_ROL_CREADOR[r]).join(', ')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
