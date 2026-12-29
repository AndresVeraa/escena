'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  calcularEdad,
  datosAcudienteSchema,
  EDAD_MINIMA,
  MAYORIA_DE_EDAD,
  necesitaAcudiente,
  registroSchema,
  respuestaRegistroSchema,
  TERMINOS,
  TEXTOS_CONSENTIMIENTO_REGISTRO,
  VERSION_CONSENTIMIENTO_REGISTRO,
  type DatosAcudiente,
  type Registro,
} from '@escena/tipos';
import {
  Boton,
  Campo,
  CampoContrasena,
  Casilla,
  IconoAtras,
  IconoCorreo,
  IconoEscudo,
  Tarjeta,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useCodigoDelEnlace } from '@/lib/cuenta';
import {
  fechaIso,
  formatearFecha,
  validar,
  type Errores,
} from '@/lib/formularios';
import {
  ACUDIENTE_VACIO,
  CamposAcudiente,
  type BorradorAcudiente,
} from './CamposAcudiente';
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

// Texto EXACTO que guarda el servidor como prueba (misma versión).
const TEXTO = TEXTOS_CONSENTIMIENTO_REGISTRO[VERSION_CONSENTIMIENTO_REGISTRO];

/** El texto de una casilla, con unas de sus palabras convertidas en enlace. */
function TextoConEnlace({
  texto,
  enlace,
  href,
}: {
  texto: string;
  enlace: string;
  href: string;
}) {
  const [antes, despues] = texto.split(enlace);
  return (
    <>
      {antes}
      <Link
        href={href}
        target="_blank"
        className="font-semibold text-texto underline underline-offset-4"
      >
        {enlace}
        <span className="sr-only"> (se abre en otra pestaña)</span>
      </Link>
      {despues}
    </>
  );
}

type Paso =
  | { tipo: 'cuenta' }
  | { tipo: 'acudiente' }
  | { tipo: 'listo'; correo: string; acudiente?: DatosAcudiente };

/**
 * Registro del oyente. De 14 a 17 años hay un segundo paso con los datos del acudiente:
 * hasta terminarlo no se envía ni se guarda nada.
 */
export function FormularioRegistro({
  conCodigo,
  menores,
}: {
  /** Mientras Escena sea con invitación. */
  conCodigo: boolean;
  /** Si se aceptan cuentas de 14 a 17 años. */
  menores: boolean;
}) {
  const [paso, setPaso] = useState<Paso>({ tipo: 'cuenta' });
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [fecha, setFecha] = useState('');
  const [acepta, setAcepta] = useState(false); // Empieza SIN marcar.
  const [terminos, setTerminos] = useState(false); // También.
  // El enlace de la invitación lo trae después de "#": escena.co/registro#CODIGO
  const delEnlace = useCodigoDelEnlace();
  const [escrito, setEscrito] = useState<string | null>(null);
  const codigo = escrito ?? delEnlace ?? '';
  const [acudiente, setAcudiente] =
    useState<BorradorAcudiente>(ACUDIENTE_VACIO);
  const f = useFormulario();

  const borrador = () => ({
    nombreUsuario,
    correo,
    contrasena,
    fechaNacimiento: fechaIso(fecha),
    acepta,
    versionConsentimiento: VERSION_CONSENTIMIENTO_REGISTRO,
    ...(conCodigo ? { codigo } : {}),
    ...(TERMINOS && terminos ? { terminos: TERMINOS.version } : {}),
  });

  async function crear(datos: Registro) {
    const r = await f.enviar(() =>
      llamarApi('POST', '/cuentas/registro', {
        cuerpo: datos,
        esquema: respuestaRegistroSchema,
      }),
    );
    if (!r) return;
    if (r.ok) {
      setContrasena('');
      setPaso({
        tipo: 'listo',
        correo: datos.correo,
        acudiente: datos.acudiente,
      });
    } else if (r.codigo === 'nombre-ocupado') {
      setPaso({ tipo: 'cuenta' });
      f.setErrorGeneral(null);
      f.setErrores({ nombreUsuario: r.mensaje });
    } else if (r.codigo === 'codigo-invalido') {
      setPaso({ tipo: 'cuenta' });
      f.setErrorGeneral(null);
      f.setErrores({ codigo: r.mensaje });
    }
  }

  async function enviarCuenta() {
    f.setErrorGeneral(null);
    const { datos, errores } = validar(registroSchema, borrador());
    const faltanTerminos: Errores =
      TERMINOS && !terminos
        ? { terminos: 'Para crear tu cuenta tienes que aceptarlos.' }
        : {};
    if (!datos || faltanTerminos.terminos) {
      f.setErrores({ ...errores, ...faltanTerminos });
      return;
    }
    const edad = calcularEdad(datos.fechaNacimiento);
    if (edad < EDAD_MINIMA) {
      f.setErrores({
        fechaNacimiento: `Para tener una cuenta en Escena necesitas al menos ${EDAD_MINIMA} años. Mientras tanto, puedes escuchar sin cuenta.`,
      });
      return;
    }
    if (!menores && edad < MAYORIA_DE_EDAD) {
      f.setErrores({
        fechaNacimiento:
          'Por ahora, Escena es solo para mayores de 18 años. No guardamos tus datos.',
      });
      return;
    }
    f.setErrores({});
    if (necesitaAcudiente(edad)) setPaso({ tipo: 'acudiente' });
    else await crear(datos);
  }

  async function enviarAcudiente() {
    const suyo = validar(datosAcudienteSchema, acudiente);
    if (!suyo.datos) {
      f.setErrores(suyo.errores);
      return;
    }
    const todo = validar(registroSchema, {
      ...borrador(),
      acudiente: suyo.datos,
    });
    if (todo.datos) await crear(todo.datos);
    else
      f.setErrores({
        correo: todo.errores['acudiente.correo'] ?? 'Revisa este correo.',
      });
  }

  if (paso.tipo === 'listo') return <Listo {...paso} fundador={conCodigo} />;

  if (paso.tipo === 'acudiente') {
    return (
      <>
        <IconoEscudo className="mx-auto size-14 text-accion" />
        <Titulo
          enfocar
          detalle={
            <p>
              Como tienes menos de 18 años, tu mamá, tu papá o quien te cuida
              tiene que autorizar tu cuenta (Ley 1581 de 2012).
            </p>
          }
        >
          Necesitamos el permiso de tu acudiente
        </Titulo>
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(enviarAcudiente)}
          className="flex flex-col gap-6"
        >
          <Tarjeta className="flex flex-col gap-5">
            <CamposAcudiente
              valor={acudiente}
              alCambiar={setAcudiente}
              errores={f.errores}
            />
          </Tarjeta>
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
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
            icono={<IconoAtras />}
            onClick={() => {
              f.setErrores({});
              f.setErrorGeneral(null);
              setPaso({ tipo: 'cuenta' });
            }}
          >
            Corregir mis datos
          </Boton>
          <p className="text-center text-texto-secundario">
            Le enviaremos un correo con un enlace para que decida. También
            puedes escuchar sin cuenta.
          </p>
        </form>
      </>
    );
  }

  return (
    <>
      <Titulo
        detalle={
          <p>
            {conCodigo
              ? 'Por ahora Escena es solo para los artistas fundadores: necesitas el código de tu invitación.'
              : 'Gratis, para seguir la música independiente.'}
          </p>
        }
      >
        Crea tu cuenta
      </Titulo>
      <Tarjeta className="flex flex-col gap-6">
        <Pestanas actual="registro" />
        <form
          method="post"
          data-formulario={f.id}
          noValidate
          onSubmit={alEnviar(enviarCuenta)}
          className="flex flex-col gap-5"
        >
          {conCodigo && (
            <div className="flex flex-col gap-1">
              <Campo
                etiqueta="Código de fundador"
                name="codigo"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={30}
                ayuda="Está en el mensaje que te enviamos. Sirve para una sola cuenta."
                value={codigo}
                onChange={(e) => setEscrito(e.target.value)}
                error={f.errores.codigo}
              />
              <Link href="/muy-pronto" className={`self-start ${CLASE_ENLACE}`}>
                No tengo código
              </Link>
            </div>
          )}
          <Campo
            etiqueta="Nombre de usuario"
            name="nombreUsuario"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={30}
            ayuda="Es el nombre que verán los demás. Letras sin tildes, números o guiones."
            value={nombreUsuario}
            onChange={(e) => setNombreUsuario(e.target.value)}
            error={f.errores.nombreUsuario}
          />
          <Campo
            etiqueta="Correo electrónico"
            type="email"
            name="correo"
            inputMode="email"
            autoComplete="email"
            placeholder="nombre@correo.com"
            maxLength={254}
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            error={f.errores.correo}
          />
          <CampoContrasena
            etiqueta="Contraseña"
            name="contrasena"
            autoComplete="new-password"
            ayuda="Al menos 8 caracteres. Una frase corta es fácil de recordar."
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            error={f.errores.contrasena}
          />
          <Campo
            etiqueta="Fecha de nacimiento"
            name="fechaNacimiento"
            inputMode="numeric"
            autoComplete="bday"
            placeholder="DD/MM/AAAA"
            ayuda={`Día, mes y año. No la mostramos a nadie.${menores ? '' : ' Por ahora, solo mayores de 18 años.'}`}
            value={fecha}
            onChange={(e) => setFecha(formatearFecha(e.target.value))}
            error={f.errores.fechaNacimiento}
          />
          <Casilla
            name="acepta"
            checked={acepta}
            onChange={(e) => setAcepta(e.target.checked)}
            error={f.errores.acepta}
          >
            <TextoConEnlace
              texto={TEXTO.autorizacion}
              enlace="política de privacidad"
              href="/privacidad"
            />
          </Casilla>
          {TERMINOS && (
            <Casilla
              name="terminos"
              checked={terminos}
              onChange={(e) => setTerminos(e.target.checked)}
              error={f.errores.terminos}
            >
              <TextoConEnlace
                texto={TERMINOS.casilla}
                enlace="términos de uso"
                href="/terminos"
              />
            </Casilla>
          )}
          {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
          <Boton
            type="submit"
            ancho="completo"
            aria-disabled={f.enviando}
            aria-busy={f.enviando}
          >
            {f.enviando ? 'Creando…' : 'Crear cuenta'}
          </Boton>
        </form>
      </Tarjeta>
    </>
  );
}

/** Dice lo mismo exista o no la cuenta: no se revela quién está en Escena. */
function Listo({
  correo,
  acudiente,
  fundador,
}: {
  correo: string;
  acudiente?: DatosAcudiente;
  fundador: boolean;
}) {
  return (
    <>
      <IconoCorreo className="mx-auto size-14 text-accion" />
      <Titulo enfocar>
        {acudiente ? '¡Solicitud enviada!' : 'Revisa tu correo'}
      </Titulo>
      <Tarjeta className="flex flex-col gap-4">
        {acudiente ? (
          <ol className="flex list-decimal flex-col gap-3 pl-5">
            <li>
              Abre el enlace que enviamos a{' '}
              <strong className="break-words">{correo}</strong> para confirmar
              tu correo.
            </li>
            <li>
              Pídele a tu acudiente que abra el suyo, en{' '}
              <strong className="break-words">{acudiente.correo}</strong>. Vence
              en 7 días.
            </li>
          </ol>
        ) : (
          <p>
            Enviamos un enlace a{' '}
            <strong className="break-words">{correo}</strong>. Ábrelo para
            terminar de crear tu cuenta.
            {fundador &&
              ' Después entras y creas tu perfil de creador: ya quedas verificado.'}
          </p>
        )}
        <p className="text-texto-secundario">
          ¿No llega? Mira en la carpeta de spam o pídelo otra vez.
        </p>
        <ReenviarConfirmacion correo={correo} />
      </Tarjeta>
      <AvisoBandeja />
    </>
  );
}
