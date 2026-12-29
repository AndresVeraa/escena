'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Falla } from '@escena/tipos';
import { Boton, IconoCheck } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { fechaCorta, haceCuanto } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';

export function FilaFalla({ falla: f }: { falla: Falla }) {
  const router = useRouter();
  const { avisar } = useSesion();
  const [ocupado, setOcupado] = useState(false);

  async function resolver() {
    if (ocupado) return;
    setOcupado(true);
    const r = await llamarApi('POST', `/moderacion/fallas/${f.id}/resuelta`);
    setOcupado(false);
    if (!r.ok) avisar(r.mensaje);
    router.refresh();
  }

  return (
    <li className="flex flex-col items-start gap-2 py-4">
      <p className="break-words whitespace-pre-wrap">{f.texto}</p>
      <p className="break-all text-texto-secundario">
        @{f.usuario} · {haceCuanto(f.creada)} · {f.pagina}
      </p>
      <p className="text-leyenda break-words text-texto-secundario">
        {f.equipo}
      </p>
      {f.resueltaEn ? (
        <p className="inline-flex items-center gap-2 text-exito">
          <IconoCheck className="size-5" />
          Resuelta el {fechaCorta(f.resueltaEn)}
        </p>
      ) : (
        <Boton
          variante="suave"
          icono={<IconoCheck />}
          aria-disabled={ocupado}
          onClick={() => void resolver()}
        >
          Marcar como resuelta
        </Boton>
      )}
    </li>
  );
}
