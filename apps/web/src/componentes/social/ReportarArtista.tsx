'use client';

import { useState } from 'react';
import { IconoBandera } from '@/componentes/ui';
import { useSesion } from '@/lib/sesion';
import { Reportar } from './Reportar';

export function ReportarArtista({ id }: { id: string }) {
  const { exigirCuenta } = useSesion();
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => exigirCuenta() && setAbierto(true)}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-md font-semibold text-texto-secundario hover:text-texto"
      >
        <IconoBandera />
        Reportar este perfil
      </button>
      {abierto && (
        <Reportar
          objeto={{ tipo: 'artista', id }}
          alCerrar={() => setAbierto(false)}
        />
      )}
    </>
  );
}
