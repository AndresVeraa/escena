'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  calcularEdad,
  datosAcudienteSchema,
  EDAD_MINIMA,
  necesitaAcudiente,
  registroSchema,
  respuestaRegistroSchema,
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
import { fechaIso, formatearFecha, validar } from '@/lib/formularios';
import {
  ACUDIENTE_VACIO,
  CamposAcudiente,
  type BorradorAcudiente,
} from './CamposAcudiente';
import { alEnviar, Aviso, AvisoBandeja, Titulo, useFormulario } from './partes';
import { Pestanas } from './Pestanas';
import { ReenviarConfirmacion } from './ReenviarConfirmacion';

// Texto EXACTO que guarda el servidor como prueba (misma versión).
const TEXTO = TEXTOS_CONSENTIMIENTO_REGISTRO[VERSION_CONSENTIMIENTO_REGISTRO];
const ENLACE = 'política de privacidad';

function TextoAutorizacion() {
  const [antes, despues] = TEXTO.autorizacion.split(ENLACE);
  return (
    <>
      {antes}
      <Link
        href="/privacidad"
        target="_blank"
        className="font-semibold text-texto underline underline-offset-4"
      >
        {ENLACE}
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
export function FormularioRegistro() {
  const [paso, setPaso] = useState<Paso>({ tipo: 'cuenta' });
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [fecha, setFecha] = useState('');
  const [acepta, setAcepta] = useState(false); // Empieza SIN marcar.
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
    }
  }

  async function enviarCuenta() {
    f.setErrorGeneral(null);
    const { datos, errores } = validar(registroSchema, borrador());
    if (!datos) {
      f.setErrores(errores);
      return;
    }
    const edad = calcularEdad(datos.fechaNacimiento);
    if (edad < EDAD_MINIMA) {
      f.setErrores({
        fechaNacimiento: `Para tener una cuenta en Escena necesitas al menos ${EDAD_MINIMA} años. Mientras tanto, puedes escuchar sin cuenta.`,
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

  if (paso.tipo === 'listo') return <Listo {...paso} />;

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
      <Titulo detalle={<p>Gratis, para seguir la música independiente.</p>}>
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
            ayuda="Día, mes y año. No la mostramos a nadie."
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
            <TextoAutorizacion />
          </Casilla>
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
}: {
  correo: string;
  acudiente?: DatosAcudiente;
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
