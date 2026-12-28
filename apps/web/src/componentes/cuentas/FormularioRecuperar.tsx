'use client';

import { useState } from 'react';
import { soloCorreoSchema } from '@escena/tipos';
import { Boton, Campo, IconoCorreo, Tarjeta } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { alEnviar, Aviso, AvisoBandeja, Titulo, useFormulario } from './partes';

export function FormularioRecuperar() {
  const [correo, setCorreo] = useState('');
  const [enviadoA, setEnviadoA] = useState<string | null>(null);
  const f = useFormulario();

  async function pedir() {
    const { datos, errores } = validar(soloCorreoSchema, { correo });
    if (!datos) {
      f.setErrores(errores);
      return;
    }
    const r = await f.enviar(() =>
      llamarApi('POST', '/cuentas/recuperar', { cuerpo: datos }),
    );
    if (r?.ok) setEnviadoA(datos.correo);
  }

  if (enviadoA) {
    return (
      <>
        <IconoCorreo className="mx-auto size-14 text-accion" />
        <Titulo
          enfocar
          detalle={
            <p>
              Si hay una cuenta con{' '}
              <strong className="break-words">{enviadoA}</strong>, le enviamos
              un enlace para crear una contraseña nueva. Vence en 1 hora.
            </p>
          }
        >
          Revisa tu correo
        </Titulo>
        <AvisoBandeja />
      </>
    );
  }
  return (
    <>
      <Titulo
        detalle={
          <p>Escribe tu correo y te enviamos un enlace para crear una nueva.</p>
        }
      >
        ¿Olvidaste tu contraseña?
      </Titulo>
      <Tarjeta>
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(pedir)}
          className="flex flex-col gap-5"
        >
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
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
          <Boton
            type="submit"
            ancho="completo"
            aria-disabled={f.enviando}
            aria-busy={f.enviando}
          >
            {f.enviando ? 'Enviando…' : 'Enviarme el enlace'}
          </Boton>
        </form>
      </Tarjeta>
    </>
  );
}
