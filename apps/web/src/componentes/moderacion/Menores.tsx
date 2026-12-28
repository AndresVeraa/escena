'use client';

import { useState } from 'react';
import type { SolicitudMenor } from '@escena/tipos';
import { Boton, IconoCorreo } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { fechaCorta } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';

const ESTADOS: Record<SolicitudMenor['estado'], string> = {
  pendiente: 'Esperando respuesta',
  vencida: 'El enlace venció',
  negada: 'No autorizó',
  revocada: 'Retiró su permiso',
};
const PARENTESCO: Record<SolicitudMenor['parentesco'], string> = {
  madre: 'Madre',
  padre: 'Padre',
  tutor: 'Tutor legal',
  otro: 'Otro acudiente',
};

export function FilaMenor({ solicitud: s }: { solicitud: SolicitudMenor }) {
  const { avisar } = useSesion();
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const puede = s.estado === 'pendiente' || s.estado === 'vencida';

  async function reenviar() {
    if (enviando) return;
    setEnviando(true);
    const r = await llamarApi('POST', `/moderacion/menores/${s.id}/reenviar`);
    setEnviando(false);
    if (r.ok) setEnviado(true);
    avisar(r.ok ? 'Enlace enviado. El anterior ya no sirve.' : r.mensaje);
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="font-semibold break-words">
          @{s.nombreUsuario} · {s.edad} años
        </p>
        <p className="break-words text-texto-secundario">
          {PARENTESCO[s.parentesco]} · {s.correoAcudiente}
        </p>
        <p className="text-texto-secundario">
          {enviado ? 'Enlace nuevo enviado' : ESTADOS[s.estado]}
          {!enviado &&
            s.estado === 'pendiente' &&
            s.venceEn &&
            ` · vence el ${fechaCorta(s.venceEn)}`}
          {s.borrarEn && ` · se borra el ${fechaCorta(s.borrarEn)}`}
        </p>
      </div>
      {puede && !enviado && (
        <Boton
          variante="secundario"
          icono={<IconoCorreo />}
          aria-disabled={enviando}
          onClick={() => void reenviar()}
        >
          Reenviar enlace
          <span className="sr-only"> al acudiente de {s.nombreUsuario}</span>
        </Boton>
      )}
    </li>
  );
}
