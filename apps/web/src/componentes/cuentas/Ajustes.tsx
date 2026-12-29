'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  cambiarContrasenaSchema,
  cambiarCorreoSchema,
  editarCuentaSchema,
  miCuentaSchema,
  NOMBRES_TEMA_REPRODUCTOR,
  TEMAS_REPRODUCTOR,
  TERMINOS,
  type MiCuenta,
} from '@escena/tipos';
import {
  useEleccionTema,
  type EleccionTema,
} from '@/componentes/reproductor/temas/preferencia';
import {
  Boton,
  Campo,
  CampoContrasena,
  IconoBasura,
  IconoCandado,
  IconoCorreo,
  IconoDescargar,
  IconoDisco,
  IconoEscudo,
  IconoExterno,
  IconoMusica,
  IconoPersona,
  Interruptor,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useMiCuenta } from '@/lib/cuenta';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';
import {
  CerrarSesion,
  DescargarDatos,
  EliminarCuenta,
} from './acciones-cuenta';
import { CalidadDeAudio } from './CalidadDeAudio';
import { alEnviar, Aviso, AvisoBandeja, Titulo, useFormulario } from './partes';
import { Fila, Grupo } from './Seccion';

type Cambio = { cuenta: MiCuenta; alGuardar: (cuenta: MiCuenta) => void };

const guardar = (cuerpo: object) =>
  llamarApi('PATCH', '/cuentas/yo', { cuerpo, esquema: miCuentaSchema });

export function Ajustes({ version }: { version: string }) {
  const router = useRouter();
  const { estudio } = useSesion();
  const { cuenta, setCuenta, error, recargar } = useMiCuenta('/ajustes');
  // El nombre y lo explícito también se usan en el resto de la web.
  const alGuardar = (nueva: MiCuenta) => {
    setCuenta(nueva);
    router.refresh();
  };

  if (!cuenta) {
    return (
      <>
        <Titulo>Ajustes</Titulo>
        {error ? (
          <>
            <Aviso tipo="error">{error}</Aviso>
            <Boton variante="secundario" onClick={recargar}>
              Reintentar
            </Boton>
          </>
        ) : (
          <p role="status" className="text-center">
            Cargando tu cuenta…
          </p>
        )}
      </>
    );
  }

  return (
    <>
      <Titulo detalle={<p>Hola, {cuenta.nombreUsuario}</p>}>Ajustes</Titulo>

      <Grupo titulo="Cuenta">
        <Fila
          icono={<IconoPersona />}
          titulo="Nombre de usuario"
          valor={cuenta.nombreUsuario}
        >
          <CambiarNombre cuenta={cuenta} alGuardar={alGuardar} />
        </Fila>
        <Fila icono={<IconoCorreo />} titulo="Correo" valor={cuenta.correo}>
          <CambiarCorreo />
        </Fila>
        <Fila icono={<IconoCandado />} titulo="Contraseña">
          <CambiarContrasena />
        </Fila>
        {(cuenta.rol === 'moderador' || cuenta.rol === 'administrador') && (
          <Link
            href="/moderacion"
            className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-texto/6"
          >
            <IconoEscudo className="size-5 shrink-0" />
            <span className="font-semibold">Ir a moderación</span>
          </Link>
        )}
        {(cuenta.rol === 'fan' || cuenta.rol === 'artista') &&
          !cuenta.esMenor && (
            <Link
              href={estudio ? '/estudio' : '/estudio/solicitud'}
              className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-texto/6"
            >
              <IconoMusica className="size-5 shrink-0" />
              <span>
                <span className="block font-semibold">
                  {estudio
                    ? 'Ir a Escena Estudio'
                    : 'Solicitar cuenta de creador'}
                </span>
                {!estudio && (
                  <span className="block text-texto-secundario">
                    Para artistas, productores, beatmakers y DJs. Es gratis.
                  </span>
                )}
              </span>
            </Link>
          )}
      </Grupo>

      <Grupo titulo="Reproductor">
        <TemaDelReproductor />
        <CalidadDeAudio />
      </Grupo>

      <Grupo titulo="Contenido y privacidad">
        <ContenidoExplicito cuenta={cuenta} alGuardar={alGuardar} />
        {cuenta.acudiente && (
          <div className="flex min-h-16 items-center gap-3 px-4 py-3">
            <IconoEscudo className="size-5 shrink-0" />
            <p>
              <span className="block font-semibold">Tu acudiente</span>
              <span className="block text-texto-secundario">
                {cuenta.acudiente.nombre} autorizó tu cuenta y puede revocar su
                permiso.
              </span>
            </p>
          </div>
        )}
        <Link
          href="/privacidad"
          target="_blank"
          className="flex min-h-16 items-center gap-3 px-4 py-3 font-semibold hover:bg-texto/6"
        >
          <IconoExterno className="size-5 shrink-0" />
          <span>
            Política de privacidad (Ley 1581)
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </span>
        </Link>
        {TERMINOS && (
          <Link
            href="/terminos"
            target="_blank"
            className="flex min-h-16 items-center gap-3 px-4 py-3 font-semibold hover:bg-texto/6"
          >
            <IconoExterno className="size-5 shrink-0" />
            <span>
              Términos de uso
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </span>
          </Link>
        )}
        <Fila icono={<IconoDescargar />} titulo="Descargar mis datos">
          <DescargarDatos />
        </Fila>
        <Fila icono={<IconoBasura />} titulo="Eliminar mi cuenta">
          <EliminarCuenta />
        </Fila>
      </Grupo>

      <CerrarSesion />
      <p className="text-center text-texto-secundario">
        Escena {version} · Colombia
      </p>
    </>
  );
}

function CambiarNombre({ cuenta, alGuardar }: Cambio) {
  const [nombre, setNombre] = useState(cuenta.nombreUsuario);
  const [listo, setListo] = useState(false);
  const f = useFormulario();

  async function cambiar() {
    setListo(false);
    const { datos, errores } = validar(editarCuentaSchema, {
      nombreUsuario: nombre,
    });
    if (!datos) {
      f.setErrores(errores);
      return;
    }
    const r = await f.enviar(() => guardar(datos));
    if (r?.ok) {
      alGuardar(r.datos);
      setNombre(r.datos.nombreUsuario);
      setListo(true);
    } else if (r?.codigo === 'nombre-ocupado') {
      f.setErrorGeneral(null);
      f.setErrores({ nombreUsuario: r.mensaje });
    }
  }

  return (
    <form
      method="post"
      data-formulario={f.id}
      noValidate
      onSubmit={alEnviar(cambiar)}
      className="flex flex-col items-start gap-4"
    >
      <Campo
        className="w-full"
        etiqueta="Nuevo nombre de usuario"
        name="nombreUsuario"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={30}
        ayuda="De 3 a 30 letras sin tildes, números o guiones."
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={f.errores.nombreUsuario}
      />
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      {listo && <Aviso tipo="listo">Guardado.</Aviso>}
      <Boton
        type="submit"
        variante="secundario"
        aria-disabled={f.enviando}
        aria-busy={f.enviando}
      >
        {f.enviando ? 'Guardando…' : 'Guardar nombre'}
      </Boton>
    </form>
  );
}

function CambiarCorreo() {
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [enviadoA, setEnviadoA] = useState<string | null>(null);
  const f = useFormulario();

  async function cambiar() {
    const { datos, errores } = validar(cambiarCorreoSchema, {
      correo,
      contrasena,
    });
    if (!datos) {
      f.setErrores(errores);
      return;
    }
    const r = await f.enviar(() =>
      llamarApi('POST', '/cuentas/yo/correo', { cuerpo: datos }),
    );
    if (r?.ok) setEnviadoA(datos.correo);
  }

  if (enviadoA) {
    return (
      <div className="flex flex-col gap-4">
        <Aviso tipo="listo">
          Enviamos un enlace a {enviadoA}. Tu correo cambia cuando lo abras;
          mientras tanto, sigues entrando con el de siempre.
        </Aviso>
        <AvisoBandeja />
      </div>
    );
  }
  return (
    <form
      method="post"
      data-formulario={f.id}
      noValidate
      onSubmit={alEnviar(cambiar)}
      className="flex flex-col items-start gap-4"
    >
      <Campo
        className="w-full"
        etiqueta="Correo nuevo"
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
        className="w-full"
        etiqueta="Tu contraseña"
        name="contrasena"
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
        aria-disabled={f.enviando}
        aria-busy={f.enviando}
      >
        {f.enviando ? 'Enviando…' : 'Enviar enlace al correo nuevo'}
      </Boton>
    </form>
  );
}

function CambiarContrasena() {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [listo, setListo] = useState(false);
  const f = useFormulario();

  async function cambiar() {
    setListo(false);
    const { datos, errores } = validar(cambiarContrasenaSchema, {
      actual,
      nueva,
    });
    if (!datos) {
      f.setErrores(errores);
      return;
    }
    const r = await f.enviar(() =>
      llamarApi('POST', '/cuentas/yo/contrasena', { cuerpo: datos }),
    );
    if (r?.ok) {
      setActual('');
      setNueva('');
      setListo(true);
    }
  }

  return (
    <form
      method="post"
      data-formulario={f.id}
      noValidate
      onSubmit={alEnviar(cambiar)}
      className="flex flex-col items-start gap-4"
    >
      <CampoContrasena
        className="w-full"
        etiqueta="Contraseña actual"
        name="actual"
        autoComplete="current-password"
        value={actual}
        onChange={(e) => setActual(e.target.value)}
        error={f.errores.actual}
      />
      <CampoContrasena
        className="w-full"
        etiqueta="Contraseña nueva"
        name="nueva"
        autoComplete="new-password"
        ayuda="Al menos 8 caracteres. Cerraremos tus otras sesiones."
        value={nueva}
        onChange={(e) => setNueva(e.target.value)}
        error={f.errores.nueva}
      />
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      {listo && (
        <Aviso tipo="listo">
          Contraseña guardada. Cerramos tus otras sesiones.
        </Aviso>
      )}
      <Boton
        type="submit"
        variante="secundario"
        aria-disabled={f.enviando}
        aria-busy={f.enviando}
      >
        {f.enviando ? 'Guardando…' : 'Guardar contraseña'}
      </Boton>
    </form>
  );
}

const OPCIONES_TEMA: { valor: EleccionTema; texto: string }[] = [
  { valor: 'artista', texto: 'El que elija cada artista' },
  ...TEMAS_REPRODUCTOR.map((t) => ({
    valor: t,
    texto: NOMBRES_TEMA_REPRODUCTOR[t],
  })),
];

function TemaDelReproductor() {
  const [eleccion, elegir] = useEleccionTema();
  return (
    <Fila
      icono={<IconoDisco />}
      titulo="Tema del reproductor"
      valor={OPCIONES_TEMA.find((o) => o.valor === eleccion)?.texto}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">Tema del reproductor</legend>
        {OPCIONES_TEMA.map((o) => (
          <label
            key={o.valor}
            className="flex min-h-11 cursor-pointer items-center gap-3"
          >
            <input
              type="radio"
              name="tema-reproductor"
              checked={eleccion === o.valor}
              onChange={() => elegir(o.valor)}
              className="size-5 accent-accion"
            />
            {o.texto}
          </label>
        ))}
      </fieldset>
      <p className="mt-2 text-texto-secundario">Se guarda en este equipo.</p>
    </Fila>
  );
}

function ContenidoExplicito({ cuenta, alGuardar }: Cambio) {
  const f = useFormulario();
  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-3">
      <span
        aria-hidden="true"
        className="inline-flex size-5 shrink-0 items-center justify-center text-micro font-bold"
      >
        18
      </span>
      <div className="min-w-0 flex-1">
        <p id="explicito" className="font-semibold">
          Mostrar contenido explícito
        </p>
        <p id="explicito-detalle" className="text-texto-secundario">
          {cuenta.esMenor
            ? 'Disponible a partir de los 18 años.'
            : 'Canciones y publicaciones que el artista marca como explícitas.'}
        </p>
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      </div>
      <Interruptor
        etiquetadoPor="explicito"
        descritoPor="explicito-detalle"
        activo={cuenta.mostrarExplicito}
        desactivado={cuenta.esMenor}
        alCambiar={async (mostrarExplicito) => {
          const r = await f.enviar(() => guardar({ mostrarExplicito }));
          if (r?.ok) alGuardar(r.datos);
        }}
      />
    </div>
  );
}
