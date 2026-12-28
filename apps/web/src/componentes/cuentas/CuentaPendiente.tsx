'use client';

import { useEffect, useState } from 'react';
import {
  datosAcudienteSchema,
  medidasSchema,
  NOMBRES_MOTIVO,
  type MedidaTomada,
  type MiCuenta,
} from '@escena/tipos';
import {
  Boton,
  IconoBasura,
  IconoCorreo,
  IconoDescargar,
  IconoEscudo,
  IconoReloj,
  Tarjeta,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useMiCuenta } from '@/lib/cuenta';
import { validar } from '@/lib/formularios';
import {
  CerrarSesion,
  DescargarDatos,
  EliminarCuenta,
} from './acciones-cuenta';
import { ACUDIENTE_VACIO, CamposAcudiente } from './CamposAcudiente';
import { alEnviar, Aviso, AvisoBandeja, Titulo, useFormulario } from './partes';
import { Fila, Grupo } from './Seccion';

const dia = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Bogota',
  }).format(new Date(iso));

/** Lo único que ve una cuenta que espera al acudiente, no fue autorizada o está suspendida. */
export function CuentaPendiente() {
  const { cuenta, error, recargar } = useMiCuenta('/cuenta-pendiente');

  if (!cuenta) {
    return error ? (
      <>
        <Aviso tipo="error">{error}</Aviso>
        <Boton variante="secundario" onClick={recargar}>
          Reintentar
        </Boton>
      </>
    ) : (
      <p role="status" className="pt-12 text-center">
        Cargando tu cuenta…
      </p>
    );
  }

  return (
    <>
      {cuenta.estado === 'suspendida' ? (
        <Suspendida cuenta={cuenta} />
      ) : cuenta.estado === 'pendiente' ? (
        <Esperando cuenta={cuenta} recargar={recargar} />
      ) : (
        <Bloqueada cuenta={cuenta} />
      )}
      <Grupo titulo="Tus datos">
        <Fila icono={<IconoDescargar />} titulo="Descargar mis datos">
          <DescargarDatos />
        </Fila>
        <Fila icono={<IconoBasura />} titulo="Eliminar mi cuenta">
          <EliminarCuenta />
        </Fila>
      </Grupo>
      <CerrarSesion />
    </>
  );
}

function Suspendida({ cuenta }: { cuenta: MiCuenta }) {
  const [porQue, setPorQue] = useState<MedidaTomada[]>([]);
  useEffect(() => {
    let vigente = true;
    void llamarApi('GET', '/medidas', { esquema: medidasSchema }).then((r) => {
      if (vigente && r.ok)
        setPorQue(
          r.datos.filter(
            (m) => m.tipo === 'suspender' && m.estado === 'vigente',
          ),
        );
    });
    return () => {
      vigente = false;
    };
  }, []);
  return (
    <>
      <IconoEscudo className="mx-auto size-14 text-accion" />
      <Titulo
        detalle={
          <p>
            {cuenta.suspendidaHasta
              ? `Vuelve a estar activa el ${dia(cuenta.suspendidaHasta)}.`
              : 'La suspensión es indefinida.'}{' '}
            No borramos nada de lo tuyo.
          </p>
        }
      >
        Tu cuenta está suspendida
      </Titulo>
      {porQue.map((m) => (
        <Tarjeta key={m.id}>
          <p className="font-semibold">{NOMBRES_MOTIVO[m.motivo]}</p>
          <p className="break-words whitespace-pre-wrap">{m.explicacion}</p>
        </Tarjeta>
      ))}
      <p className="text-center">
        Si crees que es un error, puedes apelar con el enlace del correo que te
        enviamos. Tienes 15 días desde ese correo.
      </p>
      <AvisoBandeja />
    </>
  );
}

function Bloqueada({ cuenta }: { cuenta: MiCuenta }) {
  const motivo =
    cuenta.acudiente?.estado === 'revocada'
      ? 'Tu acudiente retiró su permiso.'
      : 'Tu acudiente no autorizó tu cuenta.';
  const cuando = cuenta.borrarEn
    ? `el ${dia(cuenta.borrarEn)}`
    : 'dentro de 30 días';
  return (
    <>
      <IconoEscudo className="mx-auto size-14 text-accion" />
      <Titulo
        detalle={
          <p>
            {motivo} La borramos {cuando}.
          </p>
        }
      >
        Tu cuenta está bloqueada
      </Titulo>
      <p className="text-center">
        Si fue un error, tu acudiente puede cambiar su decisión con el enlace
        que le enviamos; sirve durante 7 días. Mientras tanto, puedes escuchar
        sin cuenta.
      </p>
    </>
  );
}

function Esperando({
  cuenta,
  recargar,
}: {
  cuenta: MiCuenta;
  recargar: () => Promise<void>;
}) {
  const [cambiando, setCambiando] = useState(false);
  const [acudiente, setAcudiente] = useState(ACUDIENTE_VACIO);
  const [aviso, setAviso] = useState<string | null>(null);
  // La hora se mira una vez, al abrir: basta para saber si el enlace venció.
  const [ahora] = useState(() => Date.now());
  const f = useFormulario();
  const venceEn = cuenta.acudiente?.venceEn;
  const vencio = !venceEn || Date.parse(venceEn) <= ahora;

  async function enviar(ruta: string, cuerpo?: object) {
    setAviso(null);
    const r = await f.enviar(() => llamarApi('POST', ruta, { cuerpo }));
    if (!r?.ok) return;
    setCambiando(false);
    setAcudiente(ACUDIENTE_VACIO);
    setAviso('Listo. Enviamos un enlace nuevo; el anterior ya no sirve.');
    await recargar();
  }

  async function cambiar() {
    const { datos, errores } = validar(datosAcudienteSchema, acudiente);
    if (datos) await enviar('/cuentas/yo/acudiente', datos);
    else f.setErrores(errores);
  }

  return (
    <>
      <IconoCorreo className="mx-auto size-14 text-accion" />
      <Titulo
        detalle={
          <p>
            Le enviamos un enlace a{' '}
            <strong className="break-words">{cuenta.acudiente?.correo}</strong>{' '}
            para que autorice tu cuenta.
          </p>
        }
      >
        Falta el permiso de tu acudiente
      </Titulo>
      <Tarjeta className="flex items-center gap-3">
        <IconoReloj className="size-6 shrink-0 text-accion" />
        <p>
          <strong className="block font-semibold">
            {vencio ? 'El enlace venció' : 'Esperando su respuesta'}
          </strong>
          <span className="text-texto-secundario">
            {vencio
              ? 'Pide uno nuevo con el botón de abajo.'
              : `El enlace vence el ${dia(venceEn)}.`}
            {cuenta.borrarEn &&
              ` Si nadie responde, borramos la cuenta el ${dia(cuenta.borrarEn)}.`}
          </span>
        </p>
      </Tarjeta>
      {aviso && <Aviso tipo="listo">{aviso}</Aviso>}
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      {cambiando ? (
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(cambiar)}
          className="flex flex-col gap-4"
        >
          <Tarjeta className="flex flex-col gap-5">
            <CamposAcudiente
              valor={acudiente}
              alCambiar={setAcudiente}
              errores={f.errores}
            />
          </Tarjeta>
          <Boton
            type="submit"
            ancho="completo"
            aria-disabled={f.enviando}
            aria-busy={f.enviando}
          >
            {f.enviando ? 'Enviando…' : 'Enviar solicitud de permiso'}
          </Boton>
          <Boton
            variante="suave"
            ancho="completo"
            onClick={() => setCambiando(false)}
          >
            Cancelar
          </Boton>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <Boton
            ancho="completo"
            aria-disabled={f.enviando}
            aria-busy={f.enviando}
            onClick={() => enviar('/cuentas/yo/acudiente/reenviar')}
          >
            {f.enviando ? 'Enviando…' : 'Reenviar correo'}
          </Boton>
          <Boton
            variante="secundario"
            ancho="completo"
            onClick={() => {
              setAviso(null);
              setCambiando(true);
            }}
          >
            Cambiar los datos del acudiente
          </Boton>
        </div>
      )}
      <AvisoBandeja />
    </>
  );
}
