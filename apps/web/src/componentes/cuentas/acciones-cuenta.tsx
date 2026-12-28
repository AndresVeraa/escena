'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { eliminarCuentaSchema } from '@escena/tipos';
import {
  Boton,
  CampoContrasena,
  IconoBasura,
  IconoDescargar,
  IconoSalir,
} from '@/componentes/ui';
import { RUTA_API } from '@/config/publico';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { alEnviar, Aviso, useFormulario } from './partes';

export function CerrarSesion() {
  const router = useRouter();
  const f = useFormulario();
  return (
    <div className="flex flex-col gap-3">
      <Boton
        variante="secundario"
        ancho="completo"
        icono={<IconoSalir />}
        aria-disabled={f.enviando}
        onClick={async () => {
          const r = await f.enviar(() => llamarApi('POST', '/cuentas/salir'));
          // 401: la sesión ya no existía, que es lo que se quería.
          if (r && (r.ok || r.estado === 401)) {
            router.replace('/entrar');
            router.refresh();
          }
        }}
      >
        Cerrar sesión
      </Boton>
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
    </div>
  );
}

export function DescargarDatos() {
  const [estado, setEstado] = useState<
    'listo' | 'descargando' | 'hecho' | 'error'
  >('listo');

  async function descargar() {
    setEstado('descargando');
    try {
      const r = await fetch(`${RUTA_API}/cuentas/yo/datos`, {
        credentials: 'same-origin',
        signal: AbortSignal.timeout(30_000),
      });
      if (!r.ok) throw new Error(`La API respondió ${r.status}`);
      // Con sangría, para que se pueda leer al abrir el archivo.
      const texto = JSON.stringify(await r.json(), null, 2);
      const url = URL.createObjectURL(
        new Blob([texto], { type: 'application/json' }),
      );
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'mis-datos-escena.json';
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setEstado('hecho');
    } catch {
      setEstado('error');
    }
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-texto-secundario">
        Un archivo con tu cuenta, tus autorizaciones, tus sesiones abiertas y lo
        que has hecho en Escena: a quién sigues, tus canciones guardadas,
        playlists, comentarios y reacciones.
      </p>
      <Boton
        variante="secundario"
        icono={<IconoDescargar />}
        aria-disabled={estado === 'descargando'}
        aria-busy={estado === 'descargando'}
        onClick={descargar}
      >
        {estado === 'descargando' ? 'Preparando…' : 'Descargar mis datos'}
      </Boton>
      {estado === 'hecho' && (
        <Aviso tipo="listo">Listo. Quedó en tus descargas.</Aviso>
      )}
      {estado === 'error' && (
        <Aviso tipo="error">
          No pudimos preparar el archivo. Inténtalo otra vez.
        </Aviso>
      )}
    </div>
  );
}

export function EliminarCuenta() {
  const router = useRouter();
  const [contrasena, setContrasena] = useState('');
  const f = useFormulario();

  async function eliminar() {
    const { datos, errores } = validar(eliminarCuentaSchema, { contrasena });
    if (!datos) {
      f.setErrores(errores);
      return;
    }
    const r = await f.enviar(() =>
      llamarApi('DELETE', '/cuentas/yo', { cuerpo: datos }),
    );
    if (r?.ok) {
      router.replace('/entrar?aviso=cuenta-eliminada');
      router.refresh();
    }
  }

  return (
    <form
      method="post"
      data-formulario={f.id}
      noValidate
      onSubmit={alEnviar(eliminar)}
      className="flex flex-col items-start gap-4"
    >
      <p>
        Borramos tu cuenta, tus playlists, tus comentarios y tus demás datos
        ahora mismo, y <strong>no se pueden recuperar</strong>. Solo conservamos
        la prueba de que nos diste tu autorización, sin tu nombre ni tu correo.
      </p>
      <CampoContrasena
        className="w-full"
        etiqueta="Tu contraseña"
        name="contrasena-eliminar"
        autoComplete="current-password"
        ayuda="Para confirmar que eres tú."
        value={contrasena}
        onChange={(e) => setContrasena(e.target.value)}
        error={f.errores.contrasena}
      />
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      <Boton
        type="submit"
        variante="secundario"
        icono={<IconoBasura />}
        aria-disabled={f.enviando}
        aria-busy={f.enviando}
      >
        {f.enviando ? 'Eliminando…' : 'Eliminar para siempre'}
      </Boton>
    </form>
  );
}
