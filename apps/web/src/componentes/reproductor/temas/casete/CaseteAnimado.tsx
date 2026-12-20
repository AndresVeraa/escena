'use client';

import { useLayoutEffect, useRef } from 'react';
import type { TipoLanzamiento } from '@escena/tipos';
import { useReproductor } from '../../ReproductorProvider';
import type { MotorTema, Pedido, SonidoTema } from '../contrato';
import { useAparato } from '../useAparato';
import {
  EscenaCasete,
  type MetaCasete,
  type PintorCasete,
} from './EscenaCasete';
import { nivelEn, useEnvolvente } from './envolvente';
import { geometriaCasete, TEMA_CASETE } from './manifiesto';
import {
  avanzar,
  estadoInstantaneo,
  type EstadoCasete,
  type FormatoCasete,
  type Objetivo,
} from './motor';

const geo = geometriaCasete(TEMA_CASETE);

/** Sencillos en casete corto; EP y álbumes en casete normal. */
const formatoDe = (tipo: TipoLanzamiento): FormatoCasete =>
  tipo === 'sencillo' ? 'corto' : 'normal';
/** Los álbumes van en lado A y lado B (con auto-reverse); lo demás, en un solo lado. */
const ladosDe = (tipo: TipoLanzamiento) => (tipo === 'album' ? 2 : 1);

const motor: MotorTema<EstadoCasete, Objetivo> = {
  instantaneo: (o, ahora) => estadoInstantaneo(o, geo, ahora),
  avanzar: (previo, o, dt, ahora) => avanzar(previo, o, dt, ahora, geo),
  quieto: (e) => e.quieto,
  soporteEnEscena: (e) => e.casete.id,
  // Mientras adelanta o retrocede, suena la cinta corriendo.
  bucles: (e) => (e.bobinado && e.velocidad !== 0 ? ['cinta'] : []),
};

const sonidos: Record<string, SonidoTema> = {
  tecla: { url: TEMA_CASETE.sonidos.tecla, volumen: 0.6 },
  cinta: { url: TEMA_CASETE.sonidos.cinta, volumen: 0.35, bucle: true },
};

/**
 * Casete animado: el motor del casete sobre el contrato común de temas.
 * Toda la animación es decorativa (aria-hidden): los controles reales son los
 * botones y la barra de progreso de fuera.
 */
export function CaseteAnimado({ abierto }: { abierto: boolean }) {
  const { actual, leerTiempo } = useReproductor();
  const pintor = useRef<PintorCasete>(null);
  const envolvente = useEnvolvente(actual?.envolventeUrl);
  // La envolvente se lee en cada fotograma, con el tiempo exacto del audio.
  const leerNivel = useRef<() => readonly [number, number] | null>(() => null);
  useLayoutEffect(() => {
    leerNivel.current = () =>
      envolvente ? nivelEn(envolvente, leerTiempo()) : null;
  }, [envolvente, leerTiempo]);

  const { soporte, menosMovimiento } = useAparato<
    EstadoCasete,
    Objetivo,
    MetaCasete
  >({
    abierto,
    motor,
    pintor,
    ladosPorTipo: ladosDe,
    meta: (c, u) => ({
      titulo: c.lanzamiento.titulo,
      artista: c.artista.nombre,
      formato: formatoDe(c.lanzamiento.tipo),
      lados: u.lados.length,
    }),
    extra: (u): Omit<Objetivo, keyof Pedido> => ({
      formato: u ? formatoDe(u.tipo) : 'normal',
      duracionLado: u?.lados[u.lado]?.total ?? 0,
      // Los dos lados de una cinta miden lo mismo: lo que dura el más largo.
      duracionCinta: Math.max(0, ...(u?.lados.map((l) => l.total) ?? [])),
      nivel: leerNivel.current(),
    }),
    sonidos,
  });

  return (
    <EscenaCasete
      ref={pintor}
      manifiesto={TEMA_CASETE}
      casete={soporte}
      fundido={menosMovimiento}
    />
  );
}
