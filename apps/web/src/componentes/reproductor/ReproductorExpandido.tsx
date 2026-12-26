'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import {
  BotonCompartir,
  IconoAnterior,
  IconoBajar,
  IconoEstrella,
  IconoLibro,
  IconoPausa,
  IconoPlay,
  IconoSiguiente,
} from '@/componentes/ui';
import { MenuCancion, rutaCancion } from '@/componentes/canciones/MenuCancion';
import { BotonGuardar } from '@/componentes/social/Marcas';
import { fechaLarga, hora } from '@/lib/fechas';
import {
  animarResorte,
  mezclar,
  reducirMovimiento,
  RESORTES,
  type AnimacionResorte,
} from '@/lib/resorte';
import { useResorte } from '@/lib/useResorte';
import { BarraProgreso } from './BarraProgreso';
import { msDesdeApertura } from './apertura';
import { InsigniaSinPerdida } from './InsigniaSinPerdida';
import { useReproductor } from './ReproductorProvider';
import { SelectorTema } from './SelectorTema';
import { temaQueSeVe, useEleccionTema } from './temas/preferencia';
import { TEMAS } from './temas/registro';

/**
 * Lo más que se espera, al abrir, para mostrar el aparato en lugar de la portada que
 * viaja: aunque el resorte siga moviéndose o falte alguna capa por llegar.
 * Las capas se precargan desde el mini reproductor (temas/precarga.ts).
 */
const ESPERA_MAXIMA_APARATO_MS = 350;
/** Margen para el fotograma en que se pinta el cambio (en celulares lentos, ~50 ms). */
const MARGEN_FOTOGRAMA_MS = 50;

/** Lo que hay que arrastrar hacia abajo (px) para cerrar. */
const UMBRAL_CERRAR = 120;

const entre0y1 = (v: number) => Math.min(Math.max(v, 0), 1);

/**
 * Reproductor grande, "Sonando ahora" (docs/patrones-de-diseno.md, sección 2).
 * - El encabezado y la fila inferior son iguales en todos los temas; solo cambia el aparato.
 * - Al abrirlo, la portada del mini reproductor viaja y crece hasta el aparato (resorte);
 *   al cerrarlo, vuelve. Con "reducir movimiento", fundido de 150 ms.
 * - Debajo se sigue deslizando: la historia de la canción, la próxima fecha y el artista.
 * - Se cierra con "Cerrar", con Esc o arrastrando el encabezado hacia abajo.
 * Usa <dialog>: el foco queda dentro mientras está abierto.
 * Todo movimiento se escribe por CSSOM (transform y opacity), compatible con la CSP.
 */
export function ReproductorExpandido() {
  const {
    actual,
    expandido,
    cerrar,
    reproduciendo,
    cargando,
    alternar,
    anterior,
    siguiente,
    cola,
    indice,
    error,
    espera,
    sinPerdida,
  } = useReproductor();
  const ruta = usePathname();
  const [eleccion] = useEleccionTema();

  const dialogo = useRef<HTMLDialogElement>(null);
  const fondo = useRef<HTMLDivElement>(null);
  const desplazable = useRef<HTMLDivElement>(null);
  const contenido = useRef<HTMLDivElement>(null);
  const aparato = useRef<HTMLDivElement>(null);
  const volando = useRef<HTMLImageElement>(null);
  const tarjetaHistoria = useRef<HTMLHeadingElement>(null);
  const transicion = useRef<AnimacionResorte | null>(null);
  // Temporizador que muestra el aparato a los 350 ms como máximo.
  const temporizadorAparato = useRef<number | undefined>(undefined);
  const aparatoVisible = useRef(true);
  // Desplazamiento del contenido al soltar el gesto de cerrar (el cierre parte de ahí).
  const desplazamientoArrastre = useRef(0);
  const arrastre = useRef<{ y: number; dy: number } | null>(null);
  const huboArrastre = useRef(false);

  // Botón que abrió el reproductor: al cerrar, el foco vuelve a él.
  const origenDelFoco = useRef<HTMLElement | null>(null);

  // Al pausar, el aparato se aleja un poco; al reproducir, vuelve (resorte).
  const escalaAparato = useResorte<HTMLDivElement>(
    reproduciendo ? 1 : 0.94,
    (el, v) => {
      el.style.transform = `scale(${v})`;
    },
    RESORTES.suave,
  );

  /** Dibuja la transición en el punto `t` (0 cerrado, 1 abierto). */
  function dibujar(
    t: number,
    viaje: ReturnType<typeof medirViaje>,
    desdeY: number,
  ) {
    if (fondo.current) fondo.current.style.opacity = String(entre0y1(t * 1.5));
    if (contenido.current) {
      const c = entre0y1((t - 0.25) / 0.75);
      contenido.current.style.opacity = String(c);
      contenido.current.style.transform = `translate3d(0, ${mezclar(32, desdeY, t)}px, 0)`;
    }
    if (viaje && volando.current) {
      const { desde, hasta } = viaje;
      const dx = (desde.left - hasta.x) * (1 - t);
      const dy = (desde.top - hasta.y) * (1 - t) + desdeY * t;
      const s = mezclar(desde.width / hasta.lado, 1, t);
      volando.current.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${s})`;
    } else if (aparato.current && !aparatoVisible.current) {
      aparato.current.style.opacity = String(entre0y1((t - 0.25) / 0.75));
    }
  }

  /** De dónde sale la portada (mini reproductor) y a dónde llega (el aparato). */
  function medirViaje() {
    const mini = document.querySelector<HTMLElement>('[data-portada-mini]');
    const destino = aparato.current?.getBoundingClientRect();
    const desde = mini?.getBoundingClientRect();
    if (!desde || !destino || desde.width === 0 || destino.width === 0)
      return null;
    const lado = Math.min(destino.width, destino.height);
    return {
      desde,
      hasta: {
        x: destino.left + (destino.width - lado) / 2,
        y: destino.top + (destino.height - lado) / 2,
        lado,
      },
    };
  }

  function prepararVolando(viaje: NonNullable<ReturnType<typeof medirViaje>>) {
    const img = volando.current;
    if (!img) return;
    img.style.left = `${viaje.hasta.x}px`;
    img.style.top = `${viaje.hasta.y}px`;
    img.style.width = `${viaje.hasta.lado}px`;
    img.style.height = `${viaje.hasta.lado}px`;
    img.style.opacity = '1';
    img.hidden = false;
  }

  function terminarVolando() {
    const img = volando.current;
    if (!img || img.hidden) return;
    // La portada se funde en el aparato (150 ms, transición de CSS de la imagen).
    img.style.opacity = '0';
    window.setTimeout(() => {
      img.hidden = true;
    }, 180);
  }

  /** Muestra el aparato y funde la portada que viaja (una sola vez por apertura). */
  function mostrarAparato() {
    window.clearTimeout(temporizadorAparato.current);
    if (aparatoVisible.current) return;
    aparatoVisible.current = true;
    if (aparato.current) aparato.current.style.opacity = '1';
    terminarVolando();
  }

  function limpiarEstilos() {
    aparatoVisible.current = true;
    for (const el of [fondo.current, contenido.current, aparato.current]) {
      if (!el) continue;
      el.style.opacity = '1';
      el.style.transform = '';
    }
  }

  // Abrir y cerrar con la transición de elemento compartido.
  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;

    if (expandido && !elemento.open) {
      transicion.current?.detener();
      origenDelFoco.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      elemento.showModal();
      desplazable.current?.scrollTo({ top: 0 });
      desplazamientoArrastre.current = 0;

      if (reducirMovimiento()) {
        limpiarEstilos();
        elemento.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
        return;
      }
      const viaje = medirViaje();
      aparatoVisible.current = false;
      if (viaje) {
        prepararVolando(viaje);
        if (aparato.current) aparato.current.style.opacity = '0';
      }
      dibujar(0, viaje, 0);
      // El aparato aparece al terminar el viaje o a los 350 ms, lo que llegue primero.
      // Se cuenta desde el toque, no desde que el diálogo se abrió.
      temporizadorAparato.current = window.setTimeout(
        mostrarAparato,
        Math.max(
          0,
          ESPERA_MAXIMA_APARATO_MS - MARGEN_FOTOGRAMA_MS - msDesdeApertura(),
        ),
      );
      transicion.current = animarResorte({
        desde: 0,
        hasta: 1,
        config: RESORTES.viaje,
        alCambiar: (t) => dibujar(t, viaje, 0),
        alTerminar: () => {
          transicion.current = null;
          mostrarAparato();
        },
      });
    }

    if (!expandido && elemento.open) {
      transicion.current?.detener();
      window.clearTimeout(temporizadorAparato.current);
      aparatoVisible.current = false;
      if (reducirMovimiento()) {
        elemento
          .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 })
          .finished.then(
            () => elemento.close(),
            () => elemento.close(),
          );
        return;
      }
      // Solo vuela de vuelta si se ve el aparato arriba (no si se deslizó a las tarjetas).
      const arriba = (desplazable.current?.scrollTop ?? 0) < 40;
      const desdeY = desplazamientoArrastre.current;
      const viaje = arriba ? medirViaje() : null;
      if (viaje) {
        // Se midió con el contenido ya arrastrado: la llegada es sin ese desplazamiento.
        viaje.hasta.y -= desdeY;
        prepararVolando(viaje);
        if (aparato.current) aparato.current.style.opacity = '0';
      }
      transicion.current = animarResorte({
        desde: 1,
        hasta: 0,
        config: RESORTES.viaje,
        alCambiar: (t) => dibujar(t, viaje, desdeY),
        alTerminar: () => {
          transicion.current = null;
          if (volando.current) volando.current.hidden = true;
          elemento.close();
        },
      });
    }
  }, [expandido]); // eslint-disable-line react-hooks/exhaustive-deps

  // Si una opción de adentro lleva a otra página (entrar, el artista), se cierra.
  const rutaAnterior = useRef(ruta);
  useEffect(() => {
    if (rutaAnterior.current === ruta) return;
    rutaAnterior.current = ruta;
    cerrar();
  }, [ruta, cerrar]);

  // Se cerró de verdad (después de la animación, o el navegador lo forzó).
  function alCerrar() {
    transicion.current?.detener();
    transicion.current = null;
    window.clearTimeout(temporizadorAparato.current);
    aparatoVisible.current = true;
    if (volando.current) volando.current.hidden = true;
    limpiarEstilos();
    cerrar();
    origenDelFoco.current?.focus();
  }

  // Colores del artista para el degradado (CSSOM: compatible con la CSP estricta).
  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento || !actual) return;
    elemento.style.setProperty(
      '--artista-primario',
      actual.artista.colores.primario,
    );
    elemento.style.setProperty(
      '--artista-secundario',
      actual.artista.colores.secundario,
    );
  }, [actual]);

  useEffect(
    () => () => {
      transicion.current?.detener();
      window.clearTimeout(temporizadorAparato.current);
    },
    [],
  );

  if (!actual) return null;

  const tema = TEMAS[temaQueSeVe(eleccion, actual.artista.tema)];
  const proxima = actual.artista.proximaFecha;

  // Gesto: arrastrar el encabezado hacia abajo cierra (con el dedo o el lápiz).
  const alPresionar = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    if ((desplazable.current?.scrollTop ?? 0) > 0) return;
    arrastre.current = { y: e.clientY, dy: 0 };
    huboArrastre.current = false;
  };
  const alMover = (e: React.PointerEvent) => {
    const a = arrastre.current;
    if (!a) return;
    a.dy = Math.max(e.clientY - a.y, 0);
    if (a.dy > 8) {
      huboArrastre.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (contenido.current)
      contenido.current.style.transform = `translate3d(0, ${a.dy}px, 0)`;
    if (fondo.current)
      fondo.current.style.opacity = String(1 - Math.min(a.dy / 600, 0.4));
  };
  const alSoltar = () => {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a) return;
    if (a.dy >= UMBRAL_CERRAR) {
      desplazamientoArrastre.current = a.dy;
      cerrar();
      return;
    }
    const el = contenido.current;
    if (!el) return;
    animarResorte({
      desde: a.dy,
      hasta: 0,
      config: RESORTES.firme,
      escala: Math.max(a.dy, 1),
      alCambiar: (y) => {
        el.style.transform = `translate3d(0, ${y}px, 0)`;
        if (fondo.current)
          fondo.current.style.opacity = String(1 - Math.min(y / 600, 0.4));
      },
    });
  };

  function irAHistoria() {
    const titulo = tarjetaHistoria.current;
    if (!titulo) return;
    titulo.scrollIntoView({
      behavior: reducirMovimiento() ? 'auto' : 'smooth',
      block: 'start',
    });
    titulo.focus({ preventScroll: true });
  }

  const botonLateral =
    'inline-flex min-w-16 flex-col items-center gap-1 text-texto-secundario transition-[color,scale] duration-200 hover:text-texto active:scale-95 disabled:opacity-40';

  return (
    <dialog
      ref={dialogo}
      aria-label={`Reproductor: ${actual.titulo}, de ${actual.artista.nombre}`}
      onClose={alCerrar}
      onCancel={(e) => {
        // Esc: se cierra con la misma animación que "Cerrar".
        e.preventDefault();
        cerrar();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-texto backdrop:bg-transparent"
    >
      {/* Fondo: degradado del artista que se mueve lento, sin desenfoque, con velo
          (todo el texto va sobre al menos un 55% de oscuridad). */}
      <div
        ref={fondo}
        aria-hidden="true"
        className="degradado-artista fixed inset-0 opacity-0"
      >
        <div className="absolute inset-0 bg-fondo/55" />
      </div>

      <div
        ref={desplazable}
        className="relative h-full overflow-y-auto overscroll-contain"
      >
        <div
          ref={contenido}
          className="mx-auto flex w-full max-w-lg flex-col px-4"
        >
          {/* "Sonando ahora": ocupa la pantalla; lo demás queda al deslizar. */}
          <section
            aria-label="Sonando ahora"
            className="flex min-h-dvh flex-col gap-6 pt-2 pb-6"
          >
            <div
              onPointerDown={alPresionar}
              onPointerMove={alMover}
              onPointerUp={alSoltar}
              onPointerCancel={alSoltar}
              onClickCapture={(e) => {
                if (huboArrastre.current) {
                  e.preventDefault();
                  e.stopPropagation();
                  huboArrastre.current = false;
                }
              }}
              className="flex touch-none flex-col gap-1"
            >
              {/* Agarradera: indica que se puede bajar (el botón Cerrar hace lo mismo). */}
              <span
                aria-hidden="true"
                className="mx-auto h-1 w-10 rounded-full bg-texto/30 md:hidden"
              />
              {/* Encabezado igual en todos los temas: Cerrar · origen · tema. */}
              {/* La columna del centro puede encogerse (minmax): así el selector nunca
                  se sale de la pantalla en 375 px. */}
              <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                <button
                  type="button"
                  onClick={cerrar}
                  className="inline-flex min-h-11 items-center gap-1 rounded-md pr-2 font-semibold"
                >
                  <IconoBajar />
                  Cerrar
                </button>
                <p className="min-w-0 text-center text-texto-secundario">
                  {/* En celular se oculta a la vista (lo sigue leyendo el lector de
                      pantalla) y queda solo el nombre, en una línea. */}
                  <span className="sr-only sm:not-sr-only sm:block sm:truncate sm:text-micro sm:tracking-wider sm:uppercase">
                    Reproduciendo desde{' '}
                  </span>
                  <span className="block truncate font-semibold text-texto">
                    {actual.artista.nombre}
                  </span>
                </p>
                <SelectorTema delArtista={actual.artista.tema} />
              </header>
            </div>

            <div ref={aparato}>
              <div
                ref={escalaAparato}
                className="overflow-hidden rounded-lg shadow-md"
              >
                <tema.Aparato abierto={expandido} />
              </div>
            </div>
            {/* Para lectores de pantalla: por qué el sonido tarda un instante. */}
            <p className="sr-only" aria-live="polite">
              {espera.pendiente ? tema.textoEspera : ''}
            </p>

            {/* Título grande a la izquierda, artista debajo y tenue. */}
            <div className="flex items-start gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h2 className="text-h2 break-words">{actual.titulo}</h2>
                <p className="flex flex-wrap items-center gap-2 text-texto-secundario">
                  <span>{actual.artista.nombre}</span>
                  {sinPerdida && <InsigniaSinPerdida />}
                  {actual.explicito && (
                    <span className="rounded-sm bg-texto-secundario px-1.5 text-micro text-fondo">
                      Explícito
                    </span>
                  )}
                </p>
              </div>
              <MenuCancion cancion={actual} />
            </div>

            <BarraProgreso className="-my-2" />

            <div className="flex items-start justify-center gap-8">
              <button type="button" onClick={anterior} className={botonLateral}>
                <span className="inline-flex size-12 items-center justify-center text-texto">
                  <IconoAnterior className="size-7" />
                </span>
                Anterior
              </button>
              <button
                type="button"
                onClick={alternar}
                aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
                aria-busy={cargando}
                className={`inline-flex size-[72px] items-center justify-center rounded-full bg-accion text-sobre-accion shadow-md transition-[scale,filter] duration-200 ease-estandar hover:brightness-110 active:scale-92 ${cargando ? 'animate-pulse' : ''}`}
              >
                {reproduciendo ? (
                  <IconoPausa className="size-8" />
                ) : (
                  <IconoPlay className="size-8" />
                )}
              </button>
              <button
                type="button"
                onClick={siguiente}
                disabled={indice + 1 >= cola.length}
                className={botonLateral}
              >
                <span className="inline-flex size-12 items-center justify-center text-texto">
                  <IconoSiguiente className="size-7" />
                </span>
                Siguiente
              </button>
            </div>
            {error && (
              <p role="alert" className="text-center text-error">
                {error}
              </p>
            )}

            {/* Fila inferior igual en todos los temas. */}
            <div className="mt-auto flex flex-wrap justify-center gap-3">
              {actual.historia && (
                <button
                  type="button"
                  onClick={irAHistoria}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-superficie px-5 font-semibold transition-[background-color,scale] duration-200 hover:bg-texto/14 active:scale-[0.97]"
                >
                  <IconoLibro />
                  Ver historia
                </button>
              )}
              {!actual.publicacionId && (
                <BotonGuardar cancion={actual} conTexto />
              )}
              <BotonCompartir
                ruta={rutaCancion(actual)}
                titulo={`${actual.titulo} · ${actual.artista.nombre}`}
                texto={`Escucha «${actual.titulo}» de ${actual.artista.nombre} en Escena`}
                variante="suave"
              />
            </div>
          </section>

          {/* Al deslizar: tarjetas sin borde con lo que solo está en Escena. */}
          <div className="flex flex-col gap-4 pb-12">
            {actual.historia && (
              <section
                aria-labelledby="titulo-historia"
                className="flex flex-col gap-3 rounded-lg bg-superficie p-5"
              >
                <h3
                  id="titulo-historia"
                  ref={tarjetaHistoria}
                  tabIndex={-1}
                  className="scroll-mt-4 text-h3 outline-none"
                >
                  La historia de «{actual.titulo}»
                </h3>
                {actual.historia.split('\n\n').map((parrafo) => (
                  <p key={parrafo.slice(0, 32)}>{parrafo}</p>
                ))}
              </section>
            )}

            {proxima && (
              <section
                aria-labelledby="titulo-proxima-fecha"
                className="flex flex-col gap-2 rounded-lg bg-superficie p-5"
              >
                <h3 id="titulo-proxima-fecha" className="text-h3">
                  Próxima fecha
                </h3>
                <p className="font-semibold">{proxima.lugar}</p>
                <p className="text-texto-secundario">
                  <time dateTime={proxima.fecha}>
                    {fechaLarga(proxima.fecha)} · {hora(proxima.fecha)}
                  </time>{' '}
                  · {proxima.ciudad}
                </p>
                {proxima.boletasUrl && (
                  <a
                    href={proxima.boletasUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex h-11 items-center self-start rounded-full bg-texto/10 px-5 font-semibold transition-colors duration-200 hover:bg-texto/16"
                  >
                    Boletas
                    <span className="sr-only">
                      {' '}
                      para {proxima.lugar} (se abre en otra pestaña)
                    </span>
                  </a>
                )}
              </section>
            )}

            <section
              aria-labelledby="titulo-sobre-artista"
              className="overflow-hidden rounded-lg bg-superficie"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={actual.artista.fotoUrl}
                alt=""
                width={512}
                height={288}
                className="aspect-video w-full object-cover"
              />
              <div className="flex flex-col gap-2 p-5">
                <p className="text-leyenda text-texto-secundario">
                  Sobre el artista
                </p>
                <h3 id="titulo-sobre-artista" className="text-h3">
                  {actual.artista.nombre}
                </h3>
                <p className="text-texto-secundario">
                  {actual.artista.ciudad} · {actual.artista.generos.join(', ')}
                </p>
                {actual.artista.biografiaCorta && (
                  <p>{actual.artista.biografiaCorta}</p>
                )}
                <Link
                  href={`/${actual.artista.slug}`}
                  onClick={cerrar}
                  className="mt-2 inline-flex h-11 items-center self-start rounded-full bg-texto/10 px-5 font-semibold transition-colors duration-200 hover:bg-texto/16"
                >
                  Ver perfil
                </Link>
              </div>
            </section>

            {actual.artista.esEjemplo && (
              <p className="flex items-center justify-center gap-2 text-center text-texto-secundario">
                <IconoEstrella className="size-4 shrink-0 text-accion" />
                Artista de ejemplo: el audio fue creado por computador para esta
                demostración.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* La portada que viaja entre el mini reproductor y el aparato. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={volando}
        src={actual.portadaUrl}
        alt=""
        hidden
        className="pointer-events-none fixed origin-top-left rounded-md shadow-md transition-opacity duration-150"
      />
    </dialog>
  );
}
