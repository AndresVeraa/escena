'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  AMBIENTES,
  BPM_MAXIMO,
  BPM_MINIMO,
  GENEROS,
  NOMBRES_AMBIENTE,
  nombreTonalidad,
  TONALIDADES,
} from '@escena/tipos';
import {
  Boton,
  Campo,
  IconoFiltros,
  Selector,
  unirClases,
} from '@/componentes/ui';
import { alEnviar } from '@/componentes/cuentas/partes';

export type ValoresFiltro = {
  q: string;
  genero: string;
  ambiente: string;
  tonalidad: string;
  bpmMinimo: string;
  bpmMaximo: string;
};

/** A la izquierda en computador; en celular y tableta se abre con "Filtros". */
export function FiltrosBeats({ inicial }: { inicial: ValoresFiltro }) {
  const router = useRouter();
  const [v, setV] = useState(inicial);
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string>();
  const poner = (cambio: Partial<ValoresFiltro>) => setV({ ...v, ...cambio });
  const puestos = Object.values(inicial).filter(Boolean).length;

  function buscar() {
    const [a, b] = [v.bpmMinimo, v.bpmMaximo].map((t) =>
      t.trim() ? Number(t) : null,
    );
    const malo = (n: number | null | undefined) =>
      n != null && (!Number.isInteger(n) || n < BPM_MINIMO || n > BPM_MAXIMO);
    if (malo(a) || malo(b))
      return setError(`Entre ${BPM_MINIMO} y ${BPM_MAXIMO}.`);
    if (a && b && a > b) return setError('El primero debe ser el menor.');
    if (v.q.trim().length === 1) poner({ q: '' });
    setError(undefined);
    const p = new URLSearchParams();
    for (const [k, x] of Object.entries(v))
      if (x.trim() && !(k === 'q' && x.trim().length < 2)) p.set(k, x.trim());
    setAbierto(false);
    router.push(`/estudio/beats${p.size ? `?${p}` : ''}`, { scroll: false });
  }

  return (
    <div className="xl:w-64 xl:shrink-0">
      <Boton
        variante="secundario"
        icono={<IconoFiltros />}
        aria-expanded={abierto}
        aria-controls="filtros-beats"
        className="xl:hidden"
        onClick={() => setAbierto(!abierto)}
      >
        Filtros{puestos > 0 && ` (${puestos})`}
      </Boton>
      <form
        method="post"
        id="filtros-beats"
        role="search"
        aria-label="Filtrar beats"
        noValidate
        onSubmit={alEnviar(buscar)}
        className={unirClases(
          'flex-col gap-5 rounded-lg border border-borde bg-superficie p-4 max-xl:mt-4 xl:flex',
          abierto ? 'flex' : 'hidden',
        )}
      >
        <Campo
          etiqueta="Nombre"
          type="search"
          maxLength={60}
          value={v.q}
          onChange={(e) => poner({ q: e.target.value })}
        />
        <Selector
          etiqueta="Género"
          vacia="Todos"
          opciones={GENEROS.map((g) => ({ valor: g, texto: g }))}
          value={v.genero}
          onChange={(e) => poner({ genero: e.target.value })}
        />
        <Selector
          etiqueta="Ambiente"
          vacia="Todos"
          opciones={AMBIENTES.map((a) => ({
            valor: a,
            texto: NOMBRES_AMBIENTE[a],
          }))}
          value={v.ambiente}
          onChange={(e) => poner({ ambiente: e.target.value })}
        />
        <Selector
          etiqueta="Tonalidad"
          vacia="Todas"
          opciones={TONALIDADES.map((t) => ({
            valor: t,
            texto: nombreTonalidad(t),
          }))}
          value={v.tonalidad}
          onChange={(e) => poner({ tonalidad: e.target.value })}
        />
        <div className="grid grid-cols-2 items-start gap-3">
          <Campo
            etiqueta="BPM desde"
            inputMode="numeric"
            maxLength={3}
            value={v.bpmMinimo}
            onChange={(e) => poner({ bpmMinimo: e.target.value })}
            error={error}
          />
          <Campo
            etiqueta="Hasta"
            inputMode="numeric"
            maxLength={3}
            value={v.bpmMaximo}
            onChange={(e) => poner({ bpmMaximo: e.target.value })}
          />
        </div>
        <Boton type="submit" variante="secundario">
          Ver beats
        </Boton>
        {puestos > 0 && (
          <Boton
            variante="suave"
            onClick={() => {
              setV({
                q: '',
                genero: '',
                ambiente: '',
                tonalidad: '',
                bpmMinimo: '',
                bpmMaximo: '',
              });
              router.push('/estudio/beats', { scroll: false });
            }}
          >
            Quitar filtros
          </Boton>
        )}
      </form>
    </div>
  );
}
