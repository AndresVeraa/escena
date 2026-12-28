'use client';

import { useEffect, useState } from 'react';
import {
  apelarSchema,
  medidaApelableSchema,
  NOMBRES_MOTIVO,
  type MedidaApelable,
} from '@escena/tipos';
import {
  alEnviar,
  Aviso,
  EnlaceBoton,
  Titulo,
  useFormulario,
} from '@/componentes/cuentas/partes';
import { AreaTexto, Boton, Tarjeta } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useCodigoDelEnlace } from '@/lib/cuenta';
import { fechaLarga } from '@/lib/fechas';
import { validar } from '@/lib/formularios';

const QUE_PASO: Record<MedidaApelable['tipo'], string> = {
  ocultar: 'Ocultamos contenido tuyo',
  explicito: 'Marcamos contenido tuyo como explícito',
  advertir: 'Te enviamos una advertencia',
  suspender: 'Suspendimos tu cuenta',
};

/** /apelar: se abre desde el correo y no necesita entrar (la cuenta puede estar suspendida). */
export function Apelar() {
  const codigo = useCodigoDelEnlace();
  const [medida, setMedida] = useState<MedidaApelable | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const f = useFormulario();

  useEffect(() => {
    if (!codigo) return;
    let vigente = true;
    void llamarApi('POST', '/apelaciones/ver', {
      cuerpo: { token: codigo },
      esquema: medidaApelableSchema,
    }).then((r) => {
      if (!vigente) return;
      if (r.ok) setMedida(r.datos);
      else setError(r.mensaje);
    });
    return () => {
      vigente = false;
    };
  }, [codigo]);

  async function enviar() {
    const { datos, errores } = validar(apelarSchema, { token: codigo, texto });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', '/apelaciones', { cuerpo: datos }),
    );
    if (r?.ok) setMedida((m) => m && { ...m, estado: 'enviada' });
  }

  if (error || codigo === '')
    return (
      <>
        <Titulo
          enfocar
          detalle={<p>{error ?? 'Ábrelo desde el correo que te enviamos.'}</p>}
        >
          Este enlace no sirve
        </Titulo>
        <EnlaceBoton href="/">Ir al inicio</EnlaceBoton>
      </>
    );
  if (!medida)
    return (
      <p role="status" className="pt-12 text-center">
        Cargando…
      </p>
    );

  const derechos = medida.motivo === 'derechos';
  return (
    <>
      <Titulo>{QUE_PASO[medida.tipo]}</Titulo>
      <Tarjeta className="flex flex-col gap-4">
        <dl className="flex flex-col gap-3">
          {[
            ['Sobre', medida.sobre],
            ['Motivo', NOMBRES_MOTIVO[medida.motivo]],
            ['Cuándo', fechaLarga(medida.fecha)],
            ...(medida.tipo === 'suspender'
              ? [
                  [
                    'Hasta',
                    medida.hasta ? fechaLarga(medida.hasta) : 'Indefinida',
                  ],
                ]
              : []),
          ].map(([que, valor]) => (
            <div key={que}>
              <dt className="text-texto-secundario">{que}</dt>
              <dd className="font-semibold break-words">{valor}</dd>
            </div>
          ))}
        </dl>
        <p className="break-words whitespace-pre-wrap">{medida.explicacion}</p>
      </Tarjeta>

      {medida.estado === 'disponible' && (
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(enviar)}
          className="flex flex-col gap-5"
        >
          <AreaTexto
            etiqueta={
              derechos
                ? '¿Es tuya o tienes permiso?'
                : '¿Por qué crees que es un error?'
            }
            ayuda={`${
              derechos
                ? 'Cuéntanos quién la hizo y qué permiso o licencia tienes. '
                : ''
            }Puedes escribirnos una sola vez, hasta el ${fechaLarga(medida.apelarHasta)}.`}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={1000}
            rows={6}
            error={f.errores.texto}
          />
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
          <Boton type="submit" ancho="completo" aria-disabled={f.enviando}>
            {f.enviando ? 'Enviando…' : 'Enviar'}
          </Boton>
        </form>
      )}
      {medida.estado === 'enviada' && (
        <Aviso tipo="listo">
          Recibimos tu mensaje. Lo revisa una persona y te respondemos por
          correo.
        </Aviso>
      )}
      {(medida.estado === 'aceptada' || medida.estado === 'negada') && (
        <Tarjeta>
          <p className="font-semibold">
            {medida.estado === 'aceptada'
              ? 'Aceptamos tu apelación y levantamos la medida.'
              : 'Volvimos a revisarlo y la medida se mantiene.'}
          </p>
          <p className="break-words whitespace-pre-wrap">{medida.respuesta}</p>
        </Tarjeta>
      )}
    </>
  );
}
