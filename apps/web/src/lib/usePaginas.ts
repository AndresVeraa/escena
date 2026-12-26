'use client';

import { useState } from 'react';
import type { ZodType } from 'zod';
import { llamarApi } from './api';

type Pagina<T> = { elementos: T[]; siguiente: string | null };

/** Lista larga por partes: empieza con la página que armó el servidor y pide las demás. */
export function usePaginas<T extends { id: string }>(
  inicial: Pagina<T>,
  ruta: string,
  leer: ZodType<Pagina<T>>,
) {
  const [previa, setPrevia] = useState(inicial);
  const [pagina, setPagina] = useState(inicial);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Si el servidor manda datos nuevos (por ejemplo, al activar lo explícito), se parte de ahí.
  if (previa !== inicial) {
    setPrevia(inicial);
    setPagina(inicial);
  }

  async function masViejas() {
    if (cargando || !pagina.siguiente) return;
    setCargando(true);
    const r = await llamarApi('GET', `${ruta}?antes=${pagina.siguiente}`, {
      esquema: leer,
    });
    setCargando(false);
    setError(r.ok ? null : r.mensaje);
    if (r.ok)
      setPagina((p) => ({
        elementos: [
          ...p.elementos,
          ...r.datos.elementos.filter(
            (n) => !p.elementos.some((e) => e.id === n.id),
          ),
        ],
        siguiente: r.datos.siguiente,
      }));
  }

  return {
    elementos: pagina.elementos,
    cambiar: (cambio: (elementos: T[]) => T[]) =>
      setPagina((p) => ({ ...p, elementos: cambio(p.elementos) })),
    hayMas: pagina.siguiente !== null,
    masViejas,
    cargando,
    error,
  };
}
