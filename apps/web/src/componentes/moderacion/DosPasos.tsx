'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { encode } from 'uqr';
import {
  codigosRespaldoSchema,
  confirmarDosPasosSchema,
  inicioDosPasosSchema,
  soloContrasenaSchema,
  type InicioDosPasos,
} from '@escena/tipos';
import {
  alEnviar,
  Aviso,
  CLASE_ENLACE,
  Titulo,
  useFormulario,
} from '@/componentes/cuentas/partes';
import {
  Boton,
  Campo,
  CampoContrasena,
  Casilla,
  Tarjeta,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';

/** El QR como un solo dibujo SVG: la CSP no deja pasar estilos en línea. */
function Qr({ texto }: { texto: string }) {
  const { data, size } = encode(texto, { border: 2 });
  const trazo = data
    .flatMap((fila, y) =>
      fila.map((negro, x) => (negro ? `M${x} ${y}h1v1h-1z` : '')),
    )
    .join('');
  return (
    <svg
      role="img"
      aria-label="Código QR para tu app de códigos"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="mx-auto w-full max-w-60 rounded-md"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={trazo} fill="#000" />
    </svg>
  );
}

function CodigosRespaldo({ codigos }: { codigos: string[] }) {
  return (
    <>
      <p>
        Guárdalos en un lugar seguro (en papel, por ejemplo). Cada uno sirve una
        vez para entrar si pierdes el teléfono. No se vuelven a mostrar.
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-md bg-campo p-4 text-center font-semibold tabular-nums select-all">
        {codigos.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </>
  );
}

function PedirContrasena<T>({
  boton,
  enviar,
}: {
  boton: string;
  enviar: (contrasena: string) => ReturnType<typeof llamarApi<T>>;
}) {
  const f = useFormulario();
  const [contrasena, setContrasena] = useState('');
  return (
    <form
      method="post"
      data-formulario={f.id}
      noValidate
      onSubmit={alEnviar(() => {
        const { datos, errores } = validar(soloContrasenaSchema, {
          contrasena,
        });
        if (datos) return f.enviar(() => enviar(datos.contrasena));
        f.setErrores(errores);
      })}
      className="flex flex-col gap-5"
    >
      <CampoContrasena
        etiqueta="Tu contraseña"
        name="contrasena"
        autoComplete="current-password"
        value={contrasena}
        onChange={(e) => setContrasena(e.target.value)}
        error={f.errores.contrasena}
      />
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      <Boton type="submit" ancho="completo" aria-disabled={f.enviando}>
        {f.enviando ? 'Un momento…' : boton}
      </Boton>
    </form>
  );
}

/** Activar la verificación en dos pasos; obligatoria antes de abrir el panel. */
export function ActivarDosPasos() {
  const router = useRouter();
  const f = useFormulario();
  const [datos, setDatos] = useState<InicioDosPasos | null>(null);
  const [codigo, setCodigo] = useState('');
  const [guardados, setGuardados] = useState(false);
  const [listo, setListo] = useState(false);

  async function confirmar() {
    const v = validar(confirmarDosPasosSchema, { codigo });
    if (!v.datos) return f.setErrores(v.errores);
    const r = await f.enviar(() =>
      llamarApi('POST', '/cuentas/yo/dos-pasos/confirmar', { cuerpo: v.datos }),
    );
    if (r?.ok) setListo(true);
  }

  if (listo && datos)
    return (
      <>
        <Titulo enfocar detalle={<p>Tu cuenta quedó protegida.</p>}>
          Guarda tus códigos de respaldo
        </Titulo>
        <Tarjeta className="flex flex-col gap-5">
          <CodigosRespaldo codigos={datos.codigos} />
          <Casilla
            checked={guardados}
            onChange={(e) => setGuardados(e.target.checked)}
          >
            Ya los guardé
          </Casilla>
          <Boton
            ancho="completo"
            aria-disabled={!guardados}
            onClick={() => {
              router.replace('/moderacion');
              router.refresh();
            }}
          >
            Abrir el panel
          </Boton>
        </Tarjeta>
      </>
    );

  if (!datos)
    return (
      <>
        <Titulo
          detalle={
            <p>
              Para moderar hacen falta tu contraseña y un código que cambia cada
              30 segundos. Así, si alguien descubre tu contraseña, igual no
              puede entrar.
            </p>
          }
        >
          Protege tu cuenta
        </Titulo>
        <Tarjeta className="flex flex-col gap-5">
          <p>
            Instala en tu celular una app de códigos: Google Authenticator,
            Microsoft Authenticator o la que ya uses.
          </p>
          <PedirContrasena
            boton="Empezar"
            enviar={async (contrasena) => {
              const r = await llamarApi('POST', '/cuentas/yo/dos-pasos', {
                cuerpo: { contrasena },
                esquema: inicioDosPasosSchema,
              });
              if (r.ok) setDatos(r.datos);
              return r;
            }}
          />
        </Tarjeta>
      </>
    );

  const clave = new URL(datos.uri).searchParams.get('secret') ?? '';
  return (
    <>
      <Titulo enfocar>Conecta tu app</Titulo>
      <Tarjeta className="flex flex-col gap-5">
        <p>1. En la app, elige agregar una cuenta y escanea este código.</p>
        <Qr texto={datos.uri} />
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold">
            No puedo escanearlo
          </summary>
          <p className="text-texto-secundario">
            Escribe esta clave en la app, como cuenta basada en tiempo:
          </p>
          <p className="rounded-md bg-campo p-3 font-semibold break-all select-all">
            {clave.match(/.{1,4}/g)?.join(' ')}
          </p>
        </details>
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(confirmar)}
          className="flex flex-col gap-5"
        >
          <Campo
            etiqueta="2. Escribe los 6 números que muestra"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            error={f.errores.codigo}
          />
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
          <Boton type="submit" ancho="completo" aria-disabled={f.enviando}>
            {f.enviando ? 'Comprobando…' : 'Activar'}
          </Boton>
        </form>
      </Tarjeta>
    </>
  );
}

/** Ya activada: crear códigos de respaldo nuevos. */
export function MisDosPasos() {
  const [codigos, setCodigos] = useState<string[] | null>(null);
  return (
    <>
      <Titulo
        detalle={
          <p>
            Tienes activada la verificación en dos pasos. Para cambiar de
            teléfono sin perder el acceso, usa la app nueva antes de borrar la
            vieja, o entra con un código de respaldo.
          </p>
        }
      >
        Mi seguridad
      </Titulo>
      <Tarjeta className="flex flex-col gap-5">
        <h2 className="text-h3">Códigos de respaldo</h2>
        {codigos ? (
          <CodigosRespaldo codigos={codigos} />
        ) : (
          <>
            <p className="text-texto-secundario">
              Si gastaste los que tenías o crees que alguien los vio, crea
              otros. Los anteriores dejan de servir.
            </p>
            <PedirContrasena
              boton="Crear códigos nuevos"
              enviar={async (contrasena) => {
                const r = await llamarApi(
                  'POST',
                  '/cuentas/yo/dos-pasos/codigos',
                  { cuerpo: { contrasena }, esquema: codigosRespaldoSchema },
                );
                if (r.ok) setCodigos(r.datos.codigos);
                return r;
              }}
            />
          </>
        )}
      </Tarjeta>
      <Link href="/moderacion" className={`${CLASE_ENLACE} self-center`}>
        Volver al panel
      </Link>
    </>
  );
}

/** La sesión tiene más de 12 horas: para moderar hay que entrar otra vez. */
export function VolverAEntrar() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Titulo
        detalle={
          <p>
            Entraste hace más de 12 horas. Para moderar te pedimos la contraseña
            y el código otra vez.
          </p>
        }
      >
        Vuelve a entrar
      </Titulo>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton
        ancho="completo"
        onClick={async () => {
          const r = await llamarApi('POST', '/cuentas/salir');
          if (!r.ok && r.estado !== 401) return setError(r.mensaje);
          router.replace('/entrar?volver=/moderacion');
          router.refresh();
        }}
      >
        Entrar otra vez
      </Boton>
      <Link href="/" className={`${CLASE_ENLACE} self-center`}>
        Ir a escuchar
      </Link>
    </>
  );
}
