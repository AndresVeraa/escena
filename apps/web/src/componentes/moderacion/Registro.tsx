'use client';

import { useState } from 'react';
import { paginaRegistroSchema, type PaginaRegistro } from '@escena/tipos';
import { Aviso } from '@/componentes/cuentas/partes';
import { Panel } from '@/componentes/estudio/partes';
import { Boton } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { ListaAcciones } from './partes';

export function Registro({ inicial }: { inicial: PaginaRegistro }) {
  const [pagina, setPagina] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function mas() {
    if (cargando) return;
    setCargando(true);
    const r = await llamarApi(
      'GET',
      `/moderacion/registro?antes=${pagina.siguiente}`,
      { esquema: paginaRegistroSchema },
    );
    setCargando(false);
    setError(r.ok ? null : r.mensaje);
    if (r.ok)
      setPagina((p) => ({
        elementos: [...p.elementos, ...r.datos.elementos],
        siguiente: r.datos.siguiente,
      }));
  }

  return (
    <Panel>
      {pagina.elementos.length === 0 ? (
        <p className="text-texto-secundario">Todavía no hay acciones.</p>
      ) : (
        <ListaAcciones acciones={pagina.elementos} />
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {pagina.siguiente && (
        <Boton
          variante="secundario"
          className="self-start"
          aria-disabled={cargando}
          onClick={() => void mas()}
        >
          {cargando ? 'Cargando…' : 'Ver más'}
        </Boton>
      )}
    </Panel>
  );
}
