'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { restablecerSchema } from '@escena/tipos';
import { Boton, CampoContrasena, Tarjeta } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useCodigoDelEnlace } from '@/lib/cuenta';
import { validar } from '@/lib/formularios';
import { alEnviar, Aviso, EnlaceBoton, Titulo, useFormulario } from './partes';

/** /verificar: confirma el correo apenas se abre el enlace y pasa a entrar. */
export function VerificarCorreo() {
  const router = useRouter();
  const codigo = useCodigoDelEnlace();
  const enviado = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Una sola vez por enlace, aunque React repita el efecto en desarrollo.
    if (!codigo || enviado.current === codigo) return;
    enviado.current = codigo;
    void llamarApi('POST', '/cuentas/verificar-correo', {
      cuerpo: { token: codigo },
    }).then((r) => {
      // replace: "atrás" no debe volver a un enlace que ya se usó.
      if (r.ok) router.replace('/entrar?aviso=correo-confirmado');
      else setError(r.mensaje);
    });
  }, [codigo, router]);

  if (error !== null || codigo === '') {
    return (
      <>
        <Titulo
          enfocar
          detalle={<p>{error ?? 'A este enlace le falta una parte.'}</p>}
        >
          No pudimos confirmar tu correo
        </Titulo>
        <p className="text-center text-texto-secundario">
          Entra con tu correo y tu contraseña: si falta confirmarlo, te
          ofrecemos un enlace nuevo.
        </p>
        <EnlaceBoton href="/entrar">Ir a entrar</EnlaceBoton>
      </>
    );
  }
  return (
    <p role="status" className="pt-12 text-center">
      Confirmando tu correo…
    </p>
  );
}

/** /restablecer: contraseña nueva con el enlace de un solo uso. */
export function RestablecerContrasena() {
  const codigo = useCodigoDelEnlace();
  const [contrasena, setContrasena] = useState('');
  const [listo, setListo] = useState(false);
  const [vencido, setVencido] = useState(false);
  const f = useFormulario();

  async function guardar() {
    const { datos, errores } = validar(restablecerSchema, {
      token: codigo,
      contrasena,
    });
    if (!datos) {
      if (errores.token) setVencido(true);
      else f.setErrores(errores);
      return;
    }
    const r = await f.enviar(() =>
      llamarApi('POST', '/cuentas/restablecer', { cuerpo: datos }),
    );
    if (r?.ok) setListo(true);
    else if (r && !r.ok && r.codigo === 'enlace-invalido') setVencido(true);
  }

  if (listo) {
    return (
      <>
        <Titulo
          enfocar
          detalle={<p>Cerramos las sesiones que tenías abiertas.</p>}
        >
          Contraseña guardada
        </Titulo>
        <EnlaceBoton href="/entrar">Entrar</EnlaceBoton>
      </>
    );
  }
  if (vencido || codigo === '') {
    return (
      <>
        <Titulo
          enfocar
          detalle={<p>Cada enlace sirve una vez y dura 1 hora.</p>}
        >
          Este enlace ya no sirve
        </Titulo>
        <EnlaceBoton href="/recuperar">Pedir uno nuevo</EnlaceBoton>
      </>
    );
  }
  return (
    <>
      <Titulo>Crea una contraseña nueva</Titulo>
      <Tarjeta>
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(guardar)}
          className="flex flex-col gap-5"
        >
          <CampoContrasena
            etiqueta="Contraseña nueva"
            name="contrasena"
            autoComplete="new-password"
            ayuda="Al menos 8 caracteres. Una frase corta es fácil de recordar."
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            error={f.errores.contrasena}
          />
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
          <Boton
            type="submit"
            ancho="completo"
            aria-disabled={f.enviando}
            aria-busy={f.enviando}
          >
            {f.enviando ? 'Guardando…' : 'Guardar contraseña'}
          </Boton>
        </form>
      </Tarjeta>
    </>
  );
}
