'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import type { TipoLanzamiento } from '@escena/tipos';
import {
  usePaginaVisible,
  usePrefiereMenosMovimiento,
} from '@/lib/preferencias';
import { useReproductor, type CancionEnCola } from '../ReproductorProvider';
import {
  ubicar,
  type MotorTema,
  type Pedido,
  type SonidoTema,
  type Ubicacion,
} from './contrato';
import { crearSonidos, type Sonidos } from './sonidos';

type Opciones<Estado, Objetivo extends Pedido, Meta> = {
  /** El reproductor está abierto (el aparato se ve). */
  abierto: boolean;
  motor: MotorTema<Estado, Objetivo>;
  pintor: RefObject<{ pintar: (estado: Estado) => void } | null>;
  /** Cuántos lados tiene el soporte de cada tipo de lanzamiento. */
  ladosPorTipo: (tipo: TipoLanzamiento) => 1 | 2;
  /** Lo que se dibuja del soporte de una canción (portada, nombres, anillos…). */
  meta: (cancion: CancionEnCola, ubicacion: Ubicacion) => Meta;
  /** Lo propio del tema en el objetivo (tamaño del disco, brazo arrastrado…). Se lee en cada fotograma. */
  extra: (ubicacion: Ubicacion | null) => Omit<Objetivo, keyof Pedido>;
  sonidos?: Record<string, SonidoTema>;
};

/**
 * Une un tema con el reproductor, igual para todos los aparatos:
 * - arma el pedido común en cada fotograma (el tiempo, directo del audio);
 * - corre el motor solo con el reproductor abierto y mientras algo se mueve;
 * - con "reducir movimiento", pinta cada cambio ya acomodado (sin animación ni sonidos);
 * - con el aparato a la vista, hace que el sonido espere a que esté listo;
 * - toca los sonidos de efecto respetando el volumen de la música.
 */
export function useAparato<Estado, Objetivo extends Pedido, Meta>({
  abierto,
  motor,
  pintor,
  ladosPorTipo,
  meta,
  extra,
  sonidos,
}: Opciones<Estado, Objetivo, Meta>) {
  const r = useReproductor();
  const menosMovimiento = usePrefiereMenosMovimiento();
  const visible = usePaginaVisible();
  const estado = useRef<Estado | null>(null);
  const despertar = useRef<() => void>(() => undefined);
  const efectos = useRef<Sonidos | null>(null);
  const metas = useRef(new Map<string, Meta>());
  // Lo que se dibuja del soporte en escena (cambia a mitad del cambio de soporte).
  const [soporte, setSoporte] = useState<Meta | null>(null);
  const mostrarSoporte = useCallback((id: string | null) => {
    setSoporte(id ? (metas.current.get(id) ?? null) : null);
  }, []);

  const { actual, reproduciendo, finDeCola, pausadoDesde, espera, tiempo } = r;
  const ubicacion = useMemo(
    () => (actual ? ubicar(actual, ladosPorTipo) : null),
    [actual, ladosPorTipo],
  );

  // Recuerda lo que se dibuja de cada soporte: durante un cambio, el que sale
  // ya no es el de la canción actual.
  const armarMeta = useRef(meta);
  const armarExtra = useRef(extra);
  useLayoutEffect(() => {
    armarMeta.current = meta;
    armarExtra.current = extra;
  });
  useEffect(() => {
    if (actual && ubicacion)
      metas.current.set(ubicacion.clave, armarMeta.current(actual, ubicacion));
  }, [actual, ubicacion]);

  // El objetivo se lee en cada fotograma.
  const leerObjetivo = useRef<() => Objetivo>(() => {
    throw new Error('sin objetivo');
  });
  const { leerTiempo } = r;
  useLayoutEffect(() => {
    leerObjetivo.current = () => {
      const u = ubicacion;
      const pedido: Pedido = {
        modo: reproduciendo ? 'sonando' : finDeCola ? 'detenido' : 'pausa',
        soporteId: u?.clave ?? null,
        lado: u?.lado ?? 0,
        progreso: u
          ? (u.lados[u.lado]?.progreso(
              Math.max(0, u.indiceEnLado),
              leerTiempo(),
            ) ?? 0)
          : 0,
        pausadoDesde,
        espera,
      };
      return { ...pedido, ...armarExtra.current(u) } as Objetivo;
    };
  });

  // Con el aparato a la vista (y con movimiento), el sonido espera a que esté listo.
  const { activarEspera, leerVolumen } = r;
  useEffect(() => {
    activarEspera(abierto && visible && !menosMovimiento);
    return () => activarEspera(false);
  }, [abierto, visible, menosMovimiento, activarEspera]);

  // Sonidos de efecto: se preparan al abrir; con "reducir movimiento", ninguno.
  useEffect(() => {
    if (!abierto || menosMovimiento || !sonidos) return;
    const s = crearSonidos(sonidos, leerVolumen);
    efectos.current = s;
    return () => {
      s.cerrar();
      efectos.current = null;
    };
  }, [abierto, menosMovimiento, sonidos, leerVolumen]);

  // Bucle de animación: solo corre con el reproductor abierto y mientras algo se mueve.
  const { confirmarListo } = r;
  useEffect(() => {
    if (!abierto) {
      estado.current = null;
      return;
    }
    const acomodar = () => {
      const e = motor.instantaneo(leerObjetivo.current(), Date.now());
      estado.current = e;
      pintor.current?.pintar(e);
      mostrarSoporte(motor.soporteEnEscena(e));
    };
    acomodar();

    if (menosMovimiento) {
      // Sin animación: cada cambio se pinta acomodado (el soporte nuevo, con un fundido).
      despertar.current = acomodar;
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
      const { estado: siguiente, eventos } = motor.avanzar(
        previo,
        objetivo,
        dt,
        Date.now(),
      );
      estado.current = siguiente;
      pintor.current?.pintar(siguiente);
      const enEscena = motor.soporteEnEscena(siguiente);
      if (enEscena !== motor.soporteEnEscena(previo)) mostrarSoporte(enEscena);
      for (const evento of eventos) {
        if (evento.tipo === 'sonido') efectos.current?.tocar(evento.sonido);
        else if (evento.esperaId !== null) confirmarListo(evento.esperaId);
      }
      efectos.current?.bucles(motor.bucles?.(siguiente) ?? []);
      if (
        motor.quieto(siguiente) &&
        objetivo.modo !== 'sonando' &&
        !objetivo.espera.pendiente
      ) {
        corriendo = false;
        efectos.current?.bucles([]);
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
      efectos.current?.bucles([]);
      despertar.current = () => undefined;
    };
  }, [abierto, menosMovimiento, motor, pintor, confirmarListo, mostrarSoporte]);

  // Cualquier cambio de lo que pide el reproductor despierta la animación.
  const clave = ubicacion?.clave;
  useEffect(() => {
    despertar.current();
  }, [reproduciendo, finDeCola, clave, espera, pausadoDesde, tiempo]);

  return {
    estado,
    soporte,
    ubicacion,
    menosMovimiento,
    /** Despierta la animación (por ejemplo, al arrastrar una pieza con la mano). */
    despertar: useCallback(() => despertar.current(), []),
  };
}
