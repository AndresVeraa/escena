'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Boton } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

/** Le pidieron cambios en su perfil y ya los hizo. */
export function PedirRevision() {
  const router = useRouter();
  const { avisar } = useSesion();
  const [enviando, setEnviando] = useState(false);
  return (
    <Boton
      variante="secundario"
      className="self-start"
      aria-disabled={enviando}
      onClick={async () => {
        setEnviando(true);
        const r = await llamarApi('POST', '/estudio/revision');
        setEnviando(false);
        avisar(r.ok ? 'Listo. Lo revisamos otra vez.' : r.mensaje);
        if (r.ok) router.refresh();
      }}
    >
      Ya lo corregí, revísenlo otra vez
    </Boton>
  );
}
