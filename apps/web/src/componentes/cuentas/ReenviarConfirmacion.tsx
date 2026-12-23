'use client';

import { useState } from 'react';
import { Boton } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { Aviso } from './partes';

/** Vuelve a enviar el enlace para confirmar el correo. */
export function ReenviarConfirmacion({ correo }: { correo: string }) {
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{
    tipo: 'error' | 'listo';
    texto: string;
  } | null>(null);

  async function reenviar() {
    setEnviando(true);
    setAviso(null);
    const r = await llamarApi('POST', '/cuentas/reenviar-confirmacion', {
      cuerpo: { correo },
    });
    setEnviando(false);
    setAviso(
      r.ok
        ? { tipo: 'listo', texto: 'Listo. Revisa también la carpeta de spam.' }
        : { tipo: 'error', texto: r.mensaje },
    );
  }

  return (
    <div className="flex flex-col gap-3 text-center">
      <Boton
        variante="secundario"
        ancho="completo"
        aria-disabled={enviando}
        aria-busy={enviando}
        onClick={reenviar}
      >
        {enviando ? 'Enviando…' : 'Reenviar el enlace'}
      </Boton>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
    </div>
  );
}
