'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { resolverApelacionSchema, type Apelacion } from '@escena/tipos';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { Nota, Panel } from '@/componentes/estudio/partes';
import { AreaTexto, Boton } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { haceCuanto } from '@/lib/fechas';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import { Medida } from './partes';

export function TarjetaApelacion({ apelacion: a }: { apelacion: Apelacion }) {
  const router = useRouter();
  const { avisar } = useSesion();
  const f = useFormulario();
  const [respuesta, setRespuesta] = useState('');
  const [nota, setNota] = useState('');

  async function resolver(acepta: boolean) {
    const { datos, errores } = validar(resolverApelacionSchema, {
      acepta,
      respuesta,
      nota: nota.trim(),
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', `/moderacion/apelaciones/${a.id}`, { cuerpo: datos }),
    );
    if (!r?.ok) return;
    avisar(acepta ? 'Medida levantada' : 'La medida se mantiene');
    router.refresh();
  }

  return (
    <Panel
      titulo={`@${a.autor}`}
      detalle={`Apeló ${haceCuanto(a.enviada).toLowerCase()} · Sobre ${a.sobre}`}
    >
      <Medida medida={a} />
      <div className="rounded-md bg-campo p-4">
        <p className="font-semibold">Lo que dice</p>
        <p className="break-words whitespace-pre-wrap">{a.texto}</p>
      </div>
      {a.casoId && (
        <Link
          href={`/moderacion/casos/${a.casoId}`}
          className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4"
        >
          Ver el caso completo
        </Link>
      )}
      {a.impedimento ? (
        <Nota>
          <p>{a.impedimento}</p>
        </Nota>
      ) : (
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(() => undefined)}
          className="flex flex-col gap-5"
        >
          {a.mismaPersona && (
            <Nota>
              <p>
                Tú tomaste esta medida y no hay nadie más en el equipo que pueda
                revisarla. Léela con ojos nuevos: quedará anotado.
              </p>
            </Nota>
          )}
          <AreaTexto
            etiqueta="Tu respuesta"
            ayuda="Le llega por correo."
            value={respuesta}
            onChange={(e) => setRespuesta(e.target.value)}
            maxLength={1000}
            error={f.errores.respuesta}
          />
          <AreaTexto
            etiqueta="Nota interna (opcional)"
            ayuda="Queda en el registro y no se puede borrar: no escribas datos personales."
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={500}
            rows={2}
            error={f.errores.nota}
          />
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
          <div className="flex flex-wrap gap-3">
            <Boton
              variante="secundario"
              aria-disabled={f.enviando}
              onClick={() => void resolver(true)}
            >
              Aceptar y levantar la medida
            </Boton>
            <Boton
              variante="secundario"
              aria-disabled={f.enviando}
              onClick={() => void resolver(false)}
            >
              Mantener la medida
            </Boton>
          </div>
        </form>
      )}
    </Panel>
  );
}
