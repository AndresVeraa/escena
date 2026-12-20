'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import {
  usePaginaVisible,
  usePrefiereMenosMovimiento,
} from '@/lib/preferencias';
import { useReproductor, type CancionEnCola } from '../../ReproductorProvider';
import {
  EscenaTocadiscos,
  type MetaDisco,
  type PintorTocadiscos,
} from './EscenaTocadiscos';
import { crearGeometria } from './geometria';
import { TEMA_TOCADISCOS } from './manifiesto';
import {
  avanzar,
  estadoInstantaneo,
  type EstadoTocadiscos,
  type Objetivo,
} from './motor';

/** Identifica el disco de una canción (el id solo es único dentro de su artista). */
const claveDisco = (c: CancionEnCola) => `${c.artista.slug}/${c.id}`;
/** Volumen del crujido respecto a la música. */
const VOLUMEN_CRUJIDO = 0.5;

/**
 * Tocadiscos animado: une el motor físico con el reproductor y pinta la escena.
 * Toda la animación es decorativa (aria-hidden): los mismos controles existen
 * como botones y barra de progreso fuera del dibujo.
 */
export function TocadiscosAnimado({ abierto }: { abierto: boolean }) {
  const r = useReproductor();
  const menosMovimiento = usePrefiereMenosMovimiento();
  const visible = usePaginaVisible();
  const geo = useMemo(() => crearGeometria(TEMA_TOCADISCOS), []);
  const pintor = useRef<PintorTocadiscos>(null);
  const estado = useRef<EstadoTocadiscos | null>(null);
  const arrastre = useRef<number | null>(null);
  const despertar = useRef<() => void>(() => undefined);
  const crujido = useRef<HTMLAudioElement | null>(null);
  const metas = useRef(new Map<string, MetaDisco>());
  // Portada y nombres del disco que está en escena (cambia a mitad del cambio de canción).
  const [discoEnEscena, setDiscoEnEscena] = useState<MetaDisco | null>(null);
  const mostrarDisco = useCallback((id: string | null) => {
    setDiscoEnEscena(id ? (metas.current.get(id) ?? null) : null);
  }, []);

  const {
    actual,
    duracion,
    reproduciendo,
    finDeCola,
    pausadoDesde,
    aterrizaje,
  } = r;
  const clave = actual ? claveDisco(actual) : null;

  // Recuerda la portada y los nombres de cada disco: durante un cambio, el que sale
  // ya no es la canción actual.
  useEffect(() => {
    if (actual && clave) {
      metas.current.set(clave, {
        titulo: actual.titulo,
        artista: actual.artista.nombre,
        portadaUrl: actual.portadaUrl,
      });
    }
  }, [actual, clave]);

  // El objetivo se lee en cada fotograma (el tiempo, directo del audio).
  const leerObjetivo = useRef<() => Objetivo>(() => {
    throw new Error('sin objetivo');
  });
  const { leerTiempo } = r;
  useLayoutEffect(() => {
    leerObjetivo.current = () => ({
      modo: reproduciendo ? 'sonando' : finDeCola ? 'detenido' : 'pausa',
      discoId: clave,
      progreso: duracion > 0 ? leerTiempo() / duracion : 0,
      pausadoDesde,
      aterrizaje,
      arrastre: arrastre.current,
    });
  });

  // Con el tocadiscos a la vista (y con movimiento), el sonido espera a la aguja.
  const { activarEsperaDeAguja, leerVolumen, tiempo } = r;
  useEffect(() => {
    activarEsperaDeAguja(abierto && visible && !menosMovimiento);
    return () => activarEsperaDeAguja(false);
  }, [abierto, visible, menosMovimiento, activarEsperaDeAguja]);

  const sonarCrujido = useCallback(() => {
    const el = crujido.current;
    const { volumen, silenciado } = leerVolumen();
    if (!el || silenciado || volumen === 0) return;
    el.volume = VOLUMEN_CRUJIDO * volumen;
    el.currentTime = 0;
    el.play().catch(() => undefined);
  }, [leerVolumen]);

  // Crujido: se prepara al abrir y se "desbloquea" en el primer toque (Safari).
  useEffect(() => {
    if (!abierto || menosMovimiento) return;
    const el = new Audio(TEMA_TOCADISCOS.sonidos.crujido);
    el.preload = 'auto';
    crujido.current = el;
    const desbloquear = () => {
      el.muted = true;
      el.play()
        .then(() => el.pause())
        .catch(() => undefined)
        .finally(() => {
          el.muted = false;
        });
    };
    document.addEventListener('pointerdown', desbloquear, {
      once: true,
      capture: true,
    });
    return () => {
      document.removeEventListener('pointerdown', desbloquear, {
        capture: true,
      });
      crujido.current = null;
    };
  }, [abierto, menosMovimiento]);

  // Bucle de animación: solo corre con el reproductor abierto y mientras algo se mueve.
  const { confirmarAterrizaje } = r;
  useEffect(() => {
    if (!abierto) {
      estado.current = null;
      return;
    }
    estado.current = estadoInstantaneo(leerObjetivo.current(), geo, Date.now());
    pintor.current?.pintar(estado.current);
    mostrarDisco(estado.current.disco.id);

    if (menosMovimiento) {
      // Sin animación: cada cambio se pinta acomodado (el disco nuevo, con un fundido).
      despertar.current = () => {
        const e = estadoInstantaneo(leerObjetivo.current(), geo, Date.now());
        estado.current = e;
        pintor.current?.pintar(e);
        mostrarDisco(e.disco.id);
      };
      return () => {
        despertar.current = () => undefined;
      };
    }

    let corriendo = false;
    let marco = 0;
    let anterior = 0;
    const paso = (t: number) => {
      const dt = Math.min(0.05, (t - anterior) / 1000);
      anterior = t;
      const previo = estado.current;
      if (!previo) return;
      const objetivo = leerObjetivo.current();
      const { estado: siguiente, eventos } = avanzar(
        previo,
        objetivo,
        dt,
        Date.now(),
        geo,
      );
      estado.current = siguiente;
      pintor.current?.pintar(siguiente);
      if (siguiente.disco.id !== previo.disco.id)
        mostrarDisco(siguiente.disco.id);
      for (const evento of eventos) {
        sonarCrujido();
        if (evento.aterrizajeId !== null)
          confirmarAterrizaje(evento.aterrizajeId);
      }
      if (
        siguiente.quieto &&
        objetivo.modo !== 'sonando' &&
        !objetivo.aterrizaje.pendiente
      ) {
        corriendo = false;
        return;
      }
      marco = requestAnimationFrame(paso);
    };
    despertar.current = () => {
      if (corriendo) return;
      corriendo = true;
      anterior = performance.now();
      marco = requestAnimationFrame(paso);
    };
    despertar.current();
    return () => {
      cancelAnimationFrame(marco);
      despertar.current = () => undefined;
    };
  }, [
    abierto,
    menosMovimiento,
    geo,
    sonarCrujido,
    confirmarAterrizaje,
    mostrarDisco,
  ]);

  // Cualquier cambio de lo que pide el reproductor despierta la animación.
  useEffect(() => {
    despertar.current();
  }, [reproduciendo, finDeCola, clave, aterrizaje, pausadoDesde, tiempo]);

  // Arrastrar el brazo con el dedo o el ratón (la barra de progreso hace lo mismo con teclado).
  const { buscar, esperarAguja } = r;
  const asa = useMemo(() => {
    const anguloDelPuntero = (e: PointerEvent) => {
      const punto = pintor.current?.aLienzo(e.clientX, e.clientY);
      return punto ? geo.anguloParaPunto(punto.x, punto.y) : null;
    };
    return {
      onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        arrastre.current = anguloDelPuntero(e);
        esperarAguja();
        despertar.current();
      },
      onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
        if (arrastre.current === null) return;
        arrastre.current = anguloDelPuntero(e) ?? arrastre.current;
        esperarAguja();
      },
      onPointerUp: () => {
        if (arrastre.current === null) return;
        const progreso = geo.progresoParaAngulo(arrastre.current);
        arrastre.current = null;
        if (duracion > 0) buscar(progreso * duracion);
        despertar.current();
      },
      onPointerCancel: () => {
        arrastre.current = null;
        despertar.current();
      },
    };
  }, [buscar, duracion, esperarAguja, geo]);

  return (
    <EscenaTocadiscos
      ref={pintor}
      manifiesto={TEMA_TOCADISCOS}
      disco={discoEnEscena}
      asa={menosMovimiento ? undefined : asa}
      fundido={menosMovimiento}
    />
  );
}
