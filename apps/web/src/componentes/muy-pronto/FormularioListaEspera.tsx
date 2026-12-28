'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  correoSchema,
  TEXTOS_CONSENTIMIENTO_LISTA_ESPERA,
  VERSION_CONSENTIMIENTO_LISTA_ESPERA,
  type SolicitudListaEspera,
} from '@escena/tipos';
import { Boton, Campo, Casilla, Tarjeta } from '@/componentes/ui';
import { CORREO_CONTACTO, RUTA_API } from '@/config/publico';

type Estado = 'editando' | 'enviando' | 'listo';

// Textos EXACTOS que guarda el servidor como prueba (misma versión).
const TEXTOS =
  TEXTOS_CONSENTIMIENTO_LISTA_ESPERA[VERSION_CONSENTIMIENTO_LISTA_ESPERA];
const ENLACE_POLITICA = 'política de privacidad';

/** Texto de la autorización, con "política de privacidad" convertido en enlace. */
function TextoAutorizacion() {
  const [antes, despues] = TEXTOS.autorizacion.split(ENLACE_POLITICA) as [
    string,
    string,
  ];
  return (
    <>
      {antes}
      <Link
        href="/privacidad"
        className="font-semibold text-texto underline underline-offset-4"
      >
        {ENLACE_POLITICA}
      </Link>
      {despues}
    </>
  );
}

function IconoCampana() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

/** Une una lista en español: "a", "a y b", "a, b y c". */
function unirConY(partes: string[]): string {
  if (partes.length <= 1) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

export function FormularioListaEspera() {
  const [correo, setCorreo] = useState('');
  const [correoTocado, setCorreoTocado] = useState(false);
  // Las dos casillas empiezan SIN marcar.
  const [mayorDeEdad, setMayorDeEdad] = useState(false);
  const [acepta, setAcepta] = useState(false);
  const [sitioWeb, setSitioWeb] = useState(''); // Campo trampa.
  const [estado, setEstado] = useState<Estado>('editando');
  const [error, setError] = useState<string | null>(null);
  const idPista = useId();
  const confirmacion = useRef<HTMLHeadingElement>(null);

  const correoValido = correoSchema.safeParse(correo).success;
  const puedeEnviar =
    correoValido && mayorDeEdad && acepta && estado !== 'enviando';

  // Al terminar, el foco pasa a la confirmación para que el lector de pantalla la lea.
  useEffect(() => {
    if (estado === 'listo') confirmacion.current?.focus();
  }, [estado]);

  // Explica qué falta, en una sola frase.
  const faltantes = [
    !correoValido && 'escribe un correo completo',
    !mayorDeEdad && 'confirma que tienes 18 años o más',
    !acepta && 'marca la casilla de autorización',
  ].filter((f): f is string => Boolean(f));
  const pista =
    faltantes.length > 0 ? `Para continuar, ${unirConY(faltantes)}.` : null;

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!puedeEnviar) return;
    setEstado('enviando');
    setError(null);

    const solicitud: SolicitudListaEspera = {
      correo,
      mayorDeEdad: true,
      acepta: true,
      versionConsentimiento: VERSION_CONSENTIMIENTO_LISTA_ESPERA,
      sitioWeb,
    };

    try {
      const respuesta = await fetch(`${RUTA_API}/lista-espera`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(solicitud),
        signal: AbortSignal.timeout(10_000),
      });
      if (respuesta.status === 202) {
        setEstado('listo');
        return;
      }
      setError(
        respuesta.status === 429
          ? 'Hiciste muchos intentos. Espera unos minutos y vuelve a intentarlo.'
          : 'No pudimos guardar tu correo. Inténtalo de nuevo en un momento.',
      );
    } catch {
      setError(
        'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.',
      );
    }
    setEstado('editando');
  }

  if (estado === 'listo') {
    return (
      <Tarjeta className="aparecer flex flex-col gap-3 text-center">
        <h2 ref={confirmacion} tabIndex={-1} className="text-h2 outline-none">
          ¡Listo! Te avisaremos cuando abramos en Cúcuta.
        </h2>
        <p className="text-texto-secundario">
          Si cambias de opinión, escríbenos a{' '}
          <a
            href={`mailto:${CORREO_CONTACTO}`}
            className="font-semibold text-texto underline underline-offset-4"
          >
            {CORREO_CONTACTO}
          </a>{' '}
          y borramos tu correo.
        </p>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta>
      <form
        method="post"
        onSubmit={enviar}
        noValidate
        className="flex flex-col gap-4"
      >
        <Campo
          etiqueta="Tu correo electrónico"
          type="email"
          name="correo"
          inputMode="email"
          autoComplete="email"
          placeholder="nombre@correo.com"
          maxLength={254}
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          onBlur={() => setCorreoTocado(true)}
          error={
            correoTocado && correo !== '' && !correoValido
              ? 'Escribe un correo completo, por ejemplo nombre@correo.com'
              : undefined
          }
        />

        <div className="flex flex-col">
          <Casilla
            name="mayorDeEdad"
            checked={mayorDeEdad}
            onChange={(e) => setMayorDeEdad(e.target.checked)}
          >
            {TEXTOS.edad}
          </Casilla>
          <Casilla
            name="acepta"
            checked={acepta}
            onChange={(e) => setAcepta(e.target.checked)}
          >
            <TextoAutorizacion />
          </Casilla>
        </div>

        {/* El botón va después de las casillas, también en el orden del teclado. */}
        <Boton
          type="submit"
          icono={<IconoCampana />}
          className="md:w-auto md:self-start"
          ancho="completo"
          aria-disabled={!puedeEnviar}
          aria-describedby={pista ? idPista : undefined}
          aria-busy={estado === 'enviando'}
        >
          {estado === 'enviando' ? 'Enviando…' : 'Avísame cuando abra'}
        </Boton>

        {/* Campo trampa: invisible para las personas y fuera del orden del teclado. */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] size-px overflow-hidden"
        >
          <label>
            Sitio web
            <input
              type="text"
              name="sitioWeb"
              tabIndex={-1}
              autoComplete="off"
              value={sitioWeb}
              onChange={(e) => setSitioWeb(e.target.value)}
            />
          </label>
        </div>

        <p
          id={idPista}
          aria-live="polite"
          className="text-texto-secundario empty:hidden"
        >
          {pista}
        </p>
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
      </form>
    </Tarjeta>
  );
}
