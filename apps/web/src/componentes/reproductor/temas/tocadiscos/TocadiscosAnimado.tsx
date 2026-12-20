'use client';

import { useMemo, useRef, type PointerEvent } from 'react';
import type { TipoLanzamiento } from '@escena/tipos';
import { useReproductor } from '../../ReproductorProvider';
import {
  cancionEn,
  type MotorTema,
  type Pedido,
  type SonidoTema,
} from '../contrato';
import { useAparato } from '../useAparato';
import {
  EscenaTocadiscos,
  type MetaDisco,
  type PintorTocadiscos,
} from './EscenaTocadiscos';
import { crearGeometria } from './geometria';
import { TEMA_TOCADISCOS, type FormatoDisco } from './manifiesto';
import {
  avanzar,
  estadoInstantaneo,
  type EstadoTocadiscos,
  type Objetivo,
} from './motor';

const geo = crearGeometria(TEMA_TOCADISCOS);

/** Sencillos en 7 pulgadas a 45 rpm; EP y álbumes en 12 a 33⅓. */
const formatoDe = (tipo: TipoLanzamiento): FormatoDisco =>
  tipo === 'sencillo' ? '7' : '12';
/** Todo el lanzamiento va en un solo lado (el lado B queda para después). */
const unLado = () => 1 as const;

/** El motor del tocadiscos visto a través del contrato común. */
const motor: MotorTema<EstadoTocadiscos, Objetivo> = {
  instantaneo: (o, ahora) => estadoInstantaneo(o, geo, ahora),
  avanzar(previo, o, dt, ahora) {
    const r = avanzar(previo, o, dt, ahora, geo);
    return {
      estado: r.estado,
      // La aguja toca el disco: suena el crujido y, si el reproductor esperaba, está listo.
      eventos: r.eventos.flatMap((e) => [
        { tipo: 'sonido' as const, sonido: 'crujido' },
        { tipo: 'listo' as const, esperaId: e.esperaId },
      ]),
    };
  },
  quieto: (e) => e.quieto,
  soporteEnEscena: (e) => e.disco.id,
};

const sonidos: Record<string, SonidoTema> = {
  crujido: { url: TEMA_TOCADISCOS.sonidos.crujido, volumen: 0.5 },
};

/**
 * Tocadiscos animado: el motor físico del tocadiscos sobre el contrato común de temas.
 * Toda la animación es decorativa (aria-hidden): los mismos controles existen
 * como botones y barra de progreso fuera del dibujo.
 */
export function TocadiscosAnimado({ abierto }: { abierto: boolean }) {
  const { actual, cola, duracion, buscar, esperarAlAparato, irA } =
    useReproductor();
  const pintor = useRef<PintorTocadiscos>(null);
  const arrastre = useRef<number | null>(null);

  const { estado, soporte, ubicacion, menosMovimiento, despertar } = useAparato<
    EstadoTocadiscos,
    Objetivo,
    MetaDisco
  >({
    abierto,
    motor,
    pintor,
    ladosPorTipo: unLado,
    meta: (c, u) => ({
      titulo: c.lanzamiento.titulo,
      artista: c.artista.nombre,
      portadaUrl: c.lanzamiento.portadaUrl,
      formato: formatoDe(c.lanzamiento.tipo),
      anillos: u.lados[0]?.anillos ?? [],
    }),
    extra: (u): Omit<Objetivo, keyof Pedido> => ({
      formato: u ? formatoDe(u.tipo) : '12',
      arrastre: arrastre.current,
    }),
    sonidos,
  });

  // Arrastrar el brazo con el dedo o el ratón (la barra de progreso hace lo mismo con teclado).
  const asa = useMemo(() => {
    const discoEnPlato = () =>
      geo.formatos[
        estado.current?.disco.formato ??
          (ubicacion ? formatoDe(ubicacion.tipo) : '12')
      ];
    const anguloDelPuntero = (e: PointerEvent) => {
      const punto = pintor.current?.aLienzo(e.clientX, e.clientY);
      return punto ? discoEnPlato().anguloParaPunto(punto.x, punto.y) : null;
    };
    /**
     * Soltar la aguja en un punto del lado: si cae en el anillo de otra canción
     * de la cola, suena esa canción desde ahí; si esa canción no está en la cola,
     * se queda en la canción actual.
     */
    const soltarEn = (progreso: number) => {
      if (!actual || !ubicacion || ubicacion.indiceEnLado < 0) return;
      const destino = cancionEn(cola, actual, ubicacion, 0, progreso);
      if (destino) return irA(destino.indiceEnCola, destino.segundos);
      const { indice } = ubicacion.lados[0]!.pistaEn(progreso);
      buscar(indice < ubicacion.indiceEnLado ? 0 : Math.max(0, duracion - 0.5));
    };
    return {
      onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        arrastre.current = anguloDelPuntero(e);
        esperarAlAparato();
        despertar();
      },
      onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
        if (arrastre.current === null) return;
        arrastre.current = anguloDelPuntero(e) ?? arrastre.current;
        esperarAlAparato();
      },
      onPointerUp: () => {
        if (arrastre.current === null) return;
        const progreso = discoEnPlato().progresoParaAngulo(arrastre.current);
        arrastre.current = null;
        soltarEn(progreso);
        despertar();
      },
      onPointerCancel: () => {
        arrastre.current = null;
        despertar();
      },
    };
  }, [
    actual,
    buscar,
    cola,
    despertar,
    duracion,
    esperarAlAparato,
    estado,
    irA,
    ubicacion,
  ]);

  return (
    <EscenaTocadiscos
      ref={pintor}
      manifiesto={TEMA_TOCADISCOS}
      disco={soporte}
      asa={menosMovimiento ? undefined : asa}
      fundido={menosMovimiento}
    />
  );
}
