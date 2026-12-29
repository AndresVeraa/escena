'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  CIUDADES,
  miEstudioSchema,
  solicitudCreadorSchema,
  TEXTOS_CONSENTIMIENTO_CREADOR,
  VERSION_CONSENTIMIENTO_CREADOR,
  type RolCreador,
} from '@escena/tipos';
import { Boton, Campo, Casilla, Selector, Tarjeta } from '@/componentes/ui';
import {
  alEnviar,
  Aviso,
  Titulo,
  useFormulario,
} from '@/componentes/cuentas/partes';
import { llamarApi } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { ElegirGeneros, ElegirRoles } from './elegir';

const TEXTOS = TEXTOS_CONSENTIMIENTO_CREADOR[VERSION_CONSENTIMIENTO_CREADOR];

/** "Los del Malecón" → "los-del-malecon" */
export const proponerDireccion = (nombre: string) =>
  nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30)
    .replace(/-$/, '');

export function SolicitudCreador({
  nombreUsuario,
  invitado,
}: {
  nombreUsuario: string;
  /** Se registró con un código de fundador: no se le pide otra vez. */
  invitado: boolean;
}) {
  const router = useRouter();
  const f = useFormulario();
  const [roles, setRoles] = useState<RolCreador[]>([]);
  const [nombre, setNombre] = useState('');
  /** null: se propone a partir del nombre artístico. */
  const [direccion, setDireccion] = useState<string | null>(null);
  const [ciudad, setCiudad] = useState('');
  const [generos, setGeneros] = useState<string[]>([]);
  const [codigo, setCodigo] = useState('');
  const [marcas, setMarcas] = useState({
    independiente: false,
    derechos: false,
    datos: false,
  });
  const [verificado, setVerificado] = useState<boolean | null>(null);
  const laDireccion = direccion ?? proponerDireccion(nombre);

  async function enviar() {
    const { datos, errores } = validar(solicitudCreadorSchema, {
      nombre,
      direccion: laDireccion,
      roles,
      ciudad,
      generos,
      ...marcas,
      versionConsentimiento: VERSION_CONSENTIMIENTO_CREADOR,
      ...(codigo.trim() ? { codigo } : {}),
    });
    if (!datos) return f.setErrores(errores);
    const r = await f.enviar(() =>
      llamarApi('POST', '/estudio/solicitud', {
        cuerpo: datos,
        esquema: miEstudioSchema,
      }),
    );
    if (r?.ok) {
      setVerificado(r.datos.verificacion === 'verificado');
      window.scrollTo(0, 0);
      return;
    }
    const campo =
      r?.codigo === 'codigo-invalido'
        ? 'codigo'
        : r?.codigo === 'direccion-ocupada'
          ? 'direccion'
          : null;
    if (r && campo) {
      f.setErrorGeneral(null);
      f.setErrores({ [campo]: r.mensaje });
    }
  }

  if (verificado !== null)
    return (
      <>
        <Titulo
          enfocar
          detalle={
            verificado ? (
              <p>
                Eres parte de los artistas fundadores de Escena y tu perfil ya
                está verificado. Todo es gratis para ti, siempre.
              </p>
            ) : (
              <p>
                Vamos a revisar tu perfil y te avisaremos por correo. Mientras
                tanto ya puedes preparar todo: se hará público cuando quede
                verificado.
              </p>
            )
          }
        >
          {verificado
            ? '¡Bienvenido a Escena Estudio!'
            : 'Recibimos tu solicitud'}
        </Titulo>
        <Boton
          ancho="completo"
          onClick={() => {
            router.replace('/estudio');
            router.refresh();
          }}
        >
          Entrar a mi estudio
        </Boton>
      </>
    );

  return (
    <>
      <Titulo
        detalle={
          <p>
            Para artistas, productores, beatmakers, DJs y quienes hacen música
            independiente. Es gratis, siempre.
            {invitado && ' Con tu invitación, quedas verificado de una vez.'}
          </p>
        }
      >
        Crea tu perfil de creador
      </Titulo>
      <form
        method="post"
        data-formulario={f.id}
        noValidate
        onSubmit={alEnviar(enviar)}
        className="flex flex-col gap-6"
      >
        <Tarjeta className="flex flex-col gap-6">
          <ElegirRoles
            roles={roles}
            alCambiar={setRoles}
            error={f.errores.roles}
          />
          <Campo
            etiqueta="Nombre artístico"
            name="nombre"
            autoComplete="off"
            maxLength={80}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            error={f.errores.nombre}
          />
          <Campo
            etiqueta="Dirección de tu perfil"
            name="direccion"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={30}
            ayuda={`Así te encuentran: escena.co/${laDireccion || nombreUsuario}. Después no se puede cambiar.`}
            value={laDireccion}
            onChange={(e) => setDireccion(e.target.value)}
            error={f.errores.direccion}
          />
          <Selector
            etiqueta="Ciudad"
            name="ciudad"
            opciones={CIUDADES.map((c) => ({ valor: c, texto: c }))}
            value={ciudad}
            onChange={(e) => setCiudad(e.target.value)}
            error={f.errores.ciudad}
          />
          <ElegirGeneros
            generos={generos}
            alCambiar={setGeneros}
            error={f.errores.generos}
          />
          {!invitado && (
            <Campo
              etiqueta="Código de fundador (opcional)"
              name="codigo"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={30}
              ayuda="Si Escena te invitó, con tu código quedas verificado de una vez."
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              error={f.errores.codigo}
            />
          )}
        </Tarjeta>
        <div className="flex flex-col gap-2">
          {(['independiente', 'derechos', 'datos'] as const).map((m) => (
            <Casilla
              key={m}
              checked={marcas[m]}
              onChange={(e) => setMarcas({ ...marcas, [m]: e.target.checked })}
              error={f.errores[m]}
            >
              {TEXTOS[m]}
            </Casilla>
          ))}
          <Link
            href="/privacidad"
            target="_blank"
            className="inline-flex min-h-11 items-center self-start pl-14 font-semibold underline underline-offset-4"
          >
            Leer la política de privacidad
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </Link>
        </div>
        {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
        <Boton type="submit" ancho="completo" aria-disabled={f.enviando}>
          {f.enviando ? 'Enviando…' : 'Crear mi perfil de creador'}
        </Boton>
      </form>
    </>
  );
}
