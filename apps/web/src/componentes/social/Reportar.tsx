'use client';

import { useId, useState } from 'react';
import {
  MOTIVOS_REPORTE,
  NOMBRES_MOTIVO,
  nuevoReporteSchema,
  type MotivoReporte,
  type TipoReportable,
} from '@escena/tipos';
import { Boton, Dialogo } from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';

export type Reportable = { tipo: TipoReportable; id: string };

const QUE: Record<TipoReportable, string> = {
  publicacion: 'esta publicación',
  comentario: 'este comentario',
  cancion: 'esta canción',
  playlist: 'esta playlist',
  artista: 'este artista',
  beat: 'este beat',
  set: 'este set',
  conversacion: 'esta conversación',
  'solicitud-fecha': 'esta solicitud',
};

export function Reportar({
  objeto,
  alCerrar,
}: {
  objeto: Reportable;
  alCerrar: () => void;
}) {
  const { avisar } = useSesion();
  const [motivo, setMotivo] = useState<MotivoReporte | null>(null);
  const [detalle, setDetalle] = useState('');
  const f = useFormulario();
  const id = useId();

  async function enviar() {
    const { datos, errores } = validar(nuevoReporteSchema, {
      ...objeto,
      motivo,
      detalle: detalle.trim(),
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', '/reportes', { cuerpo: datos }),
    );
    if (r?.ok) {
      alCerrar();
      avisar('Gracias. Lo vamos a revisar.');
    }
  }

  return (
    <Dialogo titulo={`Reportar ${QUE[objeto.tipo]}`} alCerrar={alCerrar}>
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(enviar)}
        className="flex flex-col gap-4"
      >
        <fieldset
          aria-describedby={f.errores.motivo ? `${id}-error` : undefined}
          className="flex flex-col"
        >
          <legend className="mb-2 text-texto-secundario">
            ¿Qué está mal? Nadie sabrá que lo reportaste.
            {objeto.tipo === 'conversacion' &&
              ' Moderación recibirá una copia de los últimos mensajes.'}
          </legend>
          {MOTIVOS_REPORTE.map((m) => (
            <label
              key={m}
              className="flex min-h-11 cursor-pointer items-center gap-3"
            >
              <input
                type="radio"
                name={`${id}-motivo`}
                checked={motivo === m}
                onChange={() => setMotivo(m)}
                className="size-5 accent-accion"
              />
              {NOMBRES_MOTIVO[m]}
            </label>
          ))}
        </fieldset>
        {f.errores.motivo && (
          <p id={`${id}-error`} className="text-error">
            Elige un motivo.
          </p>
        )}
        <label className="flex flex-col gap-2 font-semibold">
          Cuéntanos más (opcional)
          <textarea
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            maxLength={500}
            rows={3}
            className="rounded-sm border border-borde bg-fondo p-3 font-normal"
          />
        </label>
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <Boton type="submit" aria-disabled={f.enviando}>
          {f.enviando ? 'Enviando…' : 'Enviar reporte'}
        </Boton>
      </form>
    </Dialogo>
  );
}
