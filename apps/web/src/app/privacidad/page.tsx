import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CORREO_CONTACTO } from '@/config/publico';

export const metadata: Metadata = {
  title: 'Política de privacidad · Escena',
  description:
    'Qué datos guarda Escena de la lista de espera, para qué y cómo pedir que los borremos.',
};

function Apartado({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h2">{titulo}</h2>
      {children}
    </section>
  );
}

function CorreoContacto() {
  return (
    <a
      href={`mailto:${CORREO_CONTACTO}`}
      className="font-semibold underline underline-offset-4"
    >
      {CORREO_CONTACTO}
    </a>
  );
}

export default function Privacidad() {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Barra superior de las pantallas internas: "Volver" a la izquierda y título al centro. */}
      <header className="vidrio sticky top-0 z-10 grid h-16 grid-cols-[1fr_auto_1fr] items-center border-b border-borde bg-fondo/80 px-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 font-semibold justify-self-start"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Volver
        </Link>
        <span className="font-display font-semibold">Privacidad</span>
        <span />
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10 md:px-8">
        <div className="flex flex-col gap-3">
          <h1 className="text-display">Política de privacidad</h1>
          <p className="text-texto-secundario">
            Lista de espera de Escena · Versión del 19 de diciembre de 2026
          </p>
          {/* Se quita cuando un abogado revise el texto (docs/decisiones.md). */}
          <p className="rounded-md border border-accion/70 bg-accion/10 p-4 text-accion">
            Borrador pendiente de revisión legal. No publicar sin esa revisión.
          </p>
        </div>

        <Apartado titulo="Solo para mayores de 18 años">
          <p>
            La lista de espera es solo para personas de 18 años o más. Por eso
            te pedimos confirmarlo con una casilla. No te pedimos tu fecha de
            nacimiento.
          </p>
        </Apartado>

        <Apartado titulo="Qué datos guardamos">
          <p>Cuando te inscribes en la lista de espera guardamos:</p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>Tu correo electrónico.</li>
            <li>La fecha y la hora de tu inscripción.</li>
            <li>La dirección IP desde la que te inscribiste.</li>
            <li>Tu confirmación de que tienes 18 años o más.</li>
            <li>
              El texto exacto de las casillas que marcaste (edad y autorización)
              y su versión.
            </li>
          </ul>
          <p>No te pedimos tu nombre ni ningún otro dato.</p>
        </Apartado>

        <Apartado titulo="Para qué los usamos">
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>Tu correo, para avisarte cuando Escena abra al público.</li>
            <li>
              La fecha, la hora, la IP, tu confirmación de edad y los textos
              aceptados, como prueba de que nos diste tu autorización, como lo
              pide la Ley 1581 de 2012.
            </li>
            <li>
              La IP, también para evitar abusos, por ejemplo, limitando los
              envíos repetidos.
            </li>
          </ul>
          <p>
            No vendemos tus datos, no los usamos para mostrarte anuncios y no
            los compartimos con otras empresas para su propio uso.
          </p>
        </Apartado>

        <Apartado titulo="Dónde se guardan">
          <p>
            Tus datos se guardan en servicios de alojamiento en la nube que
            contratamos para que Escena funcione. Algunos de esos servidores
            pueden estar fuera de Colombia. Esos proveedores solo guardan los
            datos por nosotros; no pueden usarlos para otra cosa.
          </p>
        </Apartado>

        <Apartado titulo="Cuánto tiempo">
          <p>
            Guardamos tu correo hasta que abramos o hasta que nos pidas darte de
            baja o borrarlo, lo que ocurra primero. La prueba de tu autorización
            la conservamos solo el tiempo que la ley lo exija.
          </p>
        </Apartado>

        <Apartado titulo="Tus derechos">
          <p>Según la Ley 1581 de 2012, puedes:</p>
          <ul className="flex list-disc flex-col gap-2 pl-6">
            <li>Saber qué datos tuyos tenemos.</li>
            <li>Corregirlos o actualizarlos.</li>
            <li>Pedir una copia de la autorización que nos diste.</li>
            <li>Retirar tu autorización y pedir que borremos tus datos.</li>
            <li>
              Presentar una queja ante la Superintendencia de Industria y
              Comercio.
            </li>
          </ul>
        </Apartado>

        <Apartado titulo="Darte de baja o pedir que borremos tus datos">
          <p>
            Escríbenos a <CorreoContacto /> desde el correo que inscribiste y
            dinos qué necesitas. Respondemos las consultas en un máximo de 10
            días hábiles y los reclamos en un máximo de 15 días hábiles.
          </p>
        </Apartado>

        <Apartado titulo="Contacto">
          <p>
            Para cualquier pregunta sobre tus datos: <CorreoContacto />.
          </p>
        </Apartado>
      </main>
    </div>
  );
}
