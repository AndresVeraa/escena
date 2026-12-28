'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ingresoSchema } from '@escena/tipos';
import { Boton, Campo, CampoContrasena, Tarjeta } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { pedirMiCuenta } from '@/lib/cuenta';
import { validar } from '@/lib/formularios';
import {
  alEnviar,
  Aviso,
  AvisoBandeja,
  CLASE_ENLACE,
  Titulo,
  useFormulario,
} from './partes';
import { Pestanas } from './Pestanas';
import { ReenviarConfirmacion } from './ReenviarConfirmacion';

export function FormularioEntrar({
  volver,
  correoConfirmado = false,
}: {
  volver: string;
  /** Llega de confirmar su correo: el título se lo dice. */
  correoConfirmado?: boolean;
}) {
  const router = useRouter();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  /** Segundo paso: solo lo piden las cuentas que lo activaron. */
  const [codigo, setCodigo] = useState<string | null>(null);
  const [sinConfirmar, setSinConfirmar] = useState<string | null>(null);
  const f = useFormulario();

  async function entrar() {
    f.setErrorGeneral(null);
    setSinConfirmar(null);
    const { datos, errores } = validar(ingresoSchema, {
      correo,
      contrasena,
      ...(codigo === null ? {} : { codigo }),
    });
    if (!datos) {
      f.setErrores(errores);
      return;
    }
    const r = await f.enviar(async () => {
      const ingreso = await llamarApi('POST', '/cuentas/ingresar', {
        cuerpo: datos,
      });
      return ingreso.ok ? pedirMiCuenta() : ingreso;
    });
    if (!r) return;
    if (!r.ok && r.codigo === 'falta-codigo') {
      f.setErrorGeneral(null);
      setCodigo('');
      return;
    }
    if (r.ok && r.datos) {
      router.replace(
        r.datos.estado !== 'activa'
          ? '/cuenta-pendiente'
          : // Quien crea música empieza en su estudio.
            volver === '/' && r.datos.rol === 'artista'
            ? '/estudio'
            : volver,
      );
      // Para que toda la web (corazones, "Siguiendo") sepa quién entró.
      router.refresh();
    } else if (!r.ok && r.codigo === 'correo-sin-confirmar') {
      f.setErrorGeneral(null);
      setSinConfirmar(datos.correo);
    }
  }

  return (
    <>
      {correoConfirmado ? (
        <Titulo enfocar detalle={<p>Ya puedes entrar con tu contraseña.</p>}>
          ¡Correo confirmado!
        </Titulo>
      ) : (
        <Titulo>Hola de nuevo</Titulo>
      )}
      <Tarjeta className="flex flex-col gap-6">
        {codigo === null && <Pestanas actual="entrar" />}
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(entrar)}
          className="flex flex-col gap-5"
        >
          {codigo !== null ? (
            <Campo
              etiqueta="Código de tu app"
              ayuda="Los 6 números de tu app de códigos, o un código de respaldo."
              name="codigo"
              autoComplete="one-time-code"
              autoCapitalize="none"
              autoFocus
              maxLength={11}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              error={f.errores.codigo}
            />
          ) : (
            <>
              <Campo
                etiqueta="Correo electrónico"
                type="email"
                name="correo"
                inputMode="email"
                autoComplete="email"
                maxLength={254}
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                error={f.errores.correo}
              />
              <CampoContrasena
                etiqueta="Contraseña"
                name="contrasena"
                autoComplete="current-password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                error={f.errores.contrasena}
              />
            </>
          )}
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
          <Boton
            type="submit"
            ancho="completo"
            aria-disabled={f.enviando}
            aria-busy={f.enviando}
          >
            {f.enviando ? 'Entrando…' : 'Entrar'}
          </Boton>
          {codigo === null ? (
            <Link href="/recuperar" className={`${CLASE_ENLACE} self-center`}>
              ¿Olvidaste tu contraseña?
            </Link>
          ) : (
            <button
              type="button"
              className={`${CLASE_ENLACE} self-center`}
              onClick={() => {
                setCodigo(null);
                f.setErrorGeneral(null);
              }}
            >
              Usar otra cuenta
            </button>
          )}
        </form>
        {sinConfirmar && (
          <div className="flex flex-col gap-3 border-t border-borde pt-6">
            <p role="alert">
              Falta confirmar tu correo. Abre el enlace que enviamos a{' '}
              <strong className="break-words">{sinConfirmar}</strong>.
            </p>
            <ReenviarConfirmacion correo={sinConfirmar} />
          </div>
        )}
      </Tarjeta>
      {sinConfirmar && <AvisoBandeja />}
    </>
  );
}
