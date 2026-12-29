'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { ArtistaPublico } from '@escena/tipos';
import {
  BotonCompartir,
  IconoEstrella,
  IconoUbicacion,
  Logo,
} from '@/componentes/ui';
import { AccionesBarra } from '@/componentes/navegacion/Marco';
import { BotonSeguir } from '@/componentes/social/Marcas';
import { SolicitarFecha } from '@/componentes/social/SolicitarFecha';
import { useSesion } from '@/lib/sesion';
import { reducirMovimiento, RESORTES } from '@/lib/resorte';
import { useResorte } from '@/lib/useResorte';
import { BotonDinamico } from './BotonDinamico';
import { BotonEscuchar } from './BotonEscuchar';
import { EnlacesPlataformas } from './EnlacesPlataformas';

/**
 * Encabezado del perfil (docs/patrones-de-diseno.md, sección 4):
 * - Foto a sangre con el nombre enorme abajo a la izquierda, sobre el velo.
 * - Al deslizar, la foto se aleja y se apaga; cuando la fila de acciones sale de la vista,
 *   el nombre y "Escuchar" pasan a la barra superior (con resorte).
 * Todo movimiento se escribe por CSSOM (transform y opacity), compatible con la CSP.
 */
export function EncabezadoPerfil({
  artista,
  seguidores,
}: {
  artista: ArtistaPublico;
  seguidores: number;
}) {
  const { tiene } = useSesion();
  // El número cambia al instante cuando la persona sigue o deja de seguir.
  const siguiendo = tiene('artistas', artista.id);
  const [alCargar] = useState(siguiendo);
  const total = seguidores + Number(siguiendo) - Number(alCargar);
  const foto = useRef<HTMLImageElement>(null);
  const acciones = useRef<HTMLDivElement>(null);
  const [colapsado, setColapsado] = useState(false);

  // La foto se mueve más lento que la página y se encoge un poco (parallax).
  useEffect(() => {
    const imagen = foto.current;
    if (!imagen || reducirMovimiento()) return;
    let cuadro = 0;
    const actualizar = () => {
      cuadro = 0;
      const alto = imagen.offsetHeight || 1;
      const y = Math.max(window.scrollY, 0);
      const p = Math.min(y / alto, 1);
      imagen.style.transform = `translate3d(0, ${y * 0.4}px, 0) scale(${1.04 - 0.08 * p})`;
      imagen.style.opacity = String(1 - p * 0.7);
    };
    const alDeslizar = () => {
      if (!cuadro) cuadro = requestAnimationFrame(actualizar);
    };
    actualizar();
    window.addEventListener('scroll', alDeslizar, { passive: true });
    return () => {
      window.removeEventListener('scroll', alDeslizar);
      cancelAnimationFrame(cuadro);
    };
  }, []);

  // Cuando la fila de acciones queda debajo de la barra superior, se colapsa.
  useEffect(() => {
    const fila = acciones.current;
    if (!fila) return;
    const observador = new IntersectionObserver(
      ([entrada]) =>
        setColapsado(
          !entrada.isIntersecting && entrada.boundingClientRect.top < 64,
        ),
      { rootMargin: '-64px 0px 0px 0px' },
    );
    observador.observe(fila);
    return () => observador.disconnect();
  }, []);

  const fondoBarra = useResorte<HTMLDivElement>(
    colapsado ? 1 : 0,
    (el, v) => {
      el.style.opacity = String(Math.min(Math.max(v, 0), 1));
    },
    RESORTES.firme,
  );
  const contenidoBarra = useResorte<HTMLDivElement>(
    colapsado ? 1 : 0,
    (el, v) => {
      el.style.opacity = String(Math.min(Math.max(v, 0), 1));
      el.style.transform = `translate3d(0, ${(1 - v) * 12}px, 0)`;
    },
    RESORTES.suave,
  );

  const compartirEnFila = artista.botonDinamico.tipo !== 'compartir';

  return (
    <>
      <header className="sticky top-(--alto-prueba) z-20 -mb-16 h-16">
        {/* Vidrio solo cuando el encabezado se colapsa (barra de navegación). */}
        <div
          ref={fondoBarra}
          aria-hidden="true"
          className="vidrio absolute inset-0 bg-fondo/75 opacity-0"
        />
        <div className="relative mx-auto flex h-full max-w-6xl items-center gap-3 px-4 md:px-6">
          <Link
            href="/"
            aria-label="Escena, ir al inicio"
            className="inline-flex min-h-11 shrink-0 items-center rounded-md xl:hidden"
          >
            <Logo tamano="sm" />
          </Link>
          <div
            ref={contenidoBarra}
            className="flex min-w-0 flex-1 items-center justify-end gap-3 opacity-0 md:justify-between"
            // Fuera de la vista no se enfoca ni se anuncia: los mismos datos están abajo.
            aria-hidden={!colapsado}
            inert={!colapsado}
          >
            <p className="hidden min-w-0 truncate font-display text-h3 md:block">
              {artista.nombre}
            </p>
            <BotonEscuchar artista={artista} tamano="compacto" />
          </div>
          <AccionesBarra className="rounded-full bg-fondo/50" />
        </div>
      </header>

      <section aria-labelledby="nombre-artista" className="relative">
        {/* Foto a sangre. <img> simple: next/image agrega estilos en línea que la CSP bloquea. */}
        <div className="relative h-[26rem] overflow-hidden md:h-[30rem] xl:h-[34rem]">
          {/* La foto y su velo se desvanecen juntos hasta quedar transparentes (máscara):
              debajo está el mismo fondo de la página, así que no queda ninguna línea.
              Detrás del texto siempre hay al menos un 55% de oscuridad: el velo de la foto
              mientras se ve y el de la página cuando ya se desvaneció. */}
          <div className="absolute inset-0 mask-b-from-45% mask-b-to-100%">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={foto}
              src={artista.fotoUrl}
              alt=""
              className="absolute inset-0 size-full origin-top object-cover object-[70%_55%] will-change-transform xl:object-[50%_60%]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-linear-to-b from-fondo/15 via-fondo/60 via-50% to-fondo/70"
            />
          </div>
          <div className="absolute inset-x-0 bottom-0">
            <div className="mx-auto flex max-w-6xl flex-col items-start gap-3 px-4 pb-6 md:px-6">
              {(artista.esEjemplo || artista.fundador) && (
                <div className="flex flex-wrap gap-2">
                  {artista.esEjemplo && (
                    <span className="rounded-full bg-marca-celeste px-3 py-1 text-leyenda font-semibold text-sobre-accion">
                      Artista de ejemplo
                    </span>
                  )}
                  {artista.fundador && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-accion px-3 py-1 text-leyenda font-semibold text-sobre-accion">
                      <IconoEstrella className="size-4" />
                      Fundador
                    </span>
                  )}
                </div>
              )}
              <h1
                id="nombre-artista"
                className="text-h1 break-words min-[420px]:text-display xl:text-nombre 2xl:text-nombre-xl"
              >
                {artista.nombre}
              </h1>
              <p className="flex items-center gap-1 text-texto-secundario">
                <IconoUbicacion className="size-4 shrink-0" />
                {artista.ciudad} · {artista.generos.join(', ')}
              </p>
              <p className="text-texto-secundario">
                <strong className="text-texto">{total}</strong>{' '}
                {total === 1 ? 'seguidor' : 'seguidores'}
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 md:px-6">
          {artista.sinVerificar && (
            <p className="rounded-md border border-accion/60 bg-accion/10 px-4 py-3">
              Así se verá tu perfil. Por ahora solo lo ves tú: será público
              cuando quede verificado.
            </p>
          )}
          {artista.biografiaCorta && (
            <p className="max-w-prose text-texto-secundario">
              {artista.biografiaCorta}
            </p>
          )}
          <div ref={acciones} className="flex flex-wrap items-center gap-3">
            <BotonEscuchar artista={artista} />
            <BotonSeguir artista={artista} />
            <BotonDinamico artista={artista} />
            {artista.recibeFechas && <SolicitarFecha artista={artista} />}
            {/* Si el botón elegido por el artista ya es Compartir, no se repite. */}
            {compartirEnFila && (
              <BotonCompartir
                ruta={`/${artista.slug}`}
                titulo={`${artista.nombre} en Escena`}
                texto={`Escucha a ${artista.nombre} en Escena`}
                variante="suave"
              />
            )}
          </div>
          <EnlacesPlataformas
            enlaces={artista.enlaces}
            artistaId={artista.id}
            className="xl:hidden"
          />
        </div>
      </section>
    </>
  );
}
