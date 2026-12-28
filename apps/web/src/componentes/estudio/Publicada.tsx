'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import {
  NOMBRES_CREDITO,
  NOMBRES_TIPO_LANZAMIENTO,
  type LanzamientoEstudio,
} from '@escena/tipos';
import { BotonCompartir, CLASE_ENLACE_SUAVE } from '@/componentes/ui';
import { fechaLarga, hora } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';

/** ¡Publicada! (o programada): compartir es lo que sigue. */
export function Publicada({ l }: { l: LanzamientoEstudio }) {
  const { estudio } = useSesion();
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  const programado = l.estado === 'programado';
  const publico = !programado && estudio?.verificacion === 'verificado';
  const una = l.canciones.length === 1;
  const primera = l.canciones[0];
  const ruta =
    estudio &&
    (una && primera ? `/${estudio.slug}/${primera.slug}` : `/${estudio.slug}`);
  const avisados = l.canciones
    .flatMap((c) => c.creditos)
    .filter((k) => k.conPerfil && k.estado === 'pendiente');

  return (
    <main
      id="contenido"
      className="mx-auto flex w-full max-w-lg flex-col items-center gap-6 px-4 py-10 text-center"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={l.portadaUrl}
        alt=""
        width={224}
        height={224}
        className="size-56 rounded-lg object-cover shadow-md"
      />
      <div className="flex flex-col gap-2">
        <h1
          ref={titulo}
          tabIndex={-1}
          className="text-h2 outline-none md:text-h1"
        >
          {programado
            ? 'Quedó programado'
            : una
              ? '¡Tu canción ya está publicada!'
              : '¡Tu música ya está publicada!'}
        </h1>
        <p className="font-semibold">{l.titulo}</p>
        <p className="text-texto-secundario">
          {programado && l.publicarEn
            ? `Sale el ${fechaLarga(l.publicarEn)}, ${hora(l.publicarEn)}.`
            : publico
              ? `${NOMBRES_TIPO_LANZAMIENTO[l.tipo]} · Ya la puede escuchar cualquiera en Escena.`
              : 'Se verá en Escena cuando tu perfil quede verificado.'}
        </p>
      </div>
      {avisados.length > 0 && !programado && (
        <div className="w-full rounded-md border border-borde bg-superficie p-4">
          <p className="font-semibold">
            {avisados.length === 1
              ? 'Avisamos a 1 persona para que confirme su crédito'
              : `Avisamos a ${avisados.length} personas para que confirmen su crédito`}
          </p>
          <p className="text-texto-secundario">
            {avisados
              .map((k) => `${k.nombre} (${NOMBRES_CREDITO[k.tipo]})`)
              .join(', ')}
          </p>
        </div>
      )}
      <div className="flex w-full flex-col items-stretch gap-3">
        {publico && ruta && (
          <>
            <BotonCompartir
              ruta={ruta}
              titulo={`${l.titulo} · ${estudio.nombre}`}
              texto={`Escucha «${l.titulo}» en Escena`}
              variante="principal"
              className="w-full"
            />
            <Link href={ruta} className={CLASE_ENLACE_SUAVE}>
              Verla como la ven los demás
            </Link>
          </>
        )}
        <Link href="/estudio/musica" className={CLASE_ENLACE_SUAVE}>
          Ir a Mi música
        </Link>
        <Link href="/estudio/subir" className={CLASE_ENLACE_SUAVE}>
          Subir otra canción
        </Link>
      </div>
    </main>
  );
}
