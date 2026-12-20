'use client';

import {
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEventHandler,
  type ReactNode,
  type Ref,
} from 'react';
import type { ManifiestoTocadiscos } from './manifiesto';
import { posicionesCambio, type EstadoTocadiscos } from './motor';
import { recortar } from './geometria';

export type MetaDisco = { titulo: string; artista: string; portadaUrl: string };

/** Lo que el animador puede hacer con la escena sin volver a pintar React. */
export type PintorTocadiscos = {
  pintar: (estado: EstadoTocadiscos) => void;
  /** Convierte un punto de la pantalla a coordenadas del lienzo de las capas. */
  aLienzo: (
    clientX: number,
    clientY: number,
  ) => { x: number; y: number } | null;
};

type PropsEscena = {
  manifiesto: ManifiestoTocadiscos;
  /** Disco que está en escena (cambia a mitad del cambio de canción). */
  disco: MetaDisco | null;
  ref?: Ref<PintorTocadiscos>;
  /** Eventos del asa del brazo (la zona de la cápsula), para arrastrarlo. */
  asa?: {
    onPointerDown: PointerEventHandler<HTMLDivElement>;
    onPointerMove: PointerEventHandler<HTMLDivElement>;
    onPointerUp: PointerEventHandler<HTMLDivElement>;
    onPointerCancel: PointerEventHandler<HTMLDivElement>;
  };
  /** Con "reducir movimiento": el disco nuevo aparece con un fundido. */
  fundido?: boolean;
  /** Dibujo extra encima, en coordenadas del lienzo (lo usa el calibrador). */
  encima?: ReactNode;
};

const suavizar = (t: number) => t * t * (3 - 2 * t);

/**
 * Tocadiscos por capas (base, plato, disco, brazo). Solo se anima con transform.
 * La posición de cada capa sale del manifiesto, como variables CSS puestas por
 * CSSOM (compatible con la CSP estricta: nada de estilos en línea en el HTML).
 */
export function EscenaTocadiscos({
  manifiesto: m,
  disco,
  ref,
  asa,
  fundido,
  encima,
}: PropsEscena) {
  const escena = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLDivElement>(null);
  const plato = useRef<HTMLImageElement>(null);
  const discoMovil = useRef<HTMLDivElement>(null);
  const discoGiro = useRef<HTMLDivElement>(null);
  const funda = useRef<HTMLDivElement>(null);
  const brazo = useRef<HTMLDivElement>(null);
  const sombra = useRef<HTMLImageElement>(null);
  const ultimos = useRef(new Map<HTMLElement, string>());

  // Medidas del manifiesto → variables CSS.
  useEffect(() => {
    const el = escena.current;
    if (!el) return;
    const variables: Record<string, number> = {
      '--lienzo': m.lienzo,
      '--recorte-x': m.recorte.x,
      '--recorte-y': m.recorte.y,
      '--recorte-ancho': m.recorte.ancho,
      '--recorte-alto': m.recorte.alto,
      '--centro-x': m.centro.x,
      '--centro-y': m.centro.y,
      '--radio-plato': m.plato.radio,
      '--radio-disco': m.disco.radio,
      '--etiqueta-rel': (m.disco.radioEtiqueta / m.disco.radio) * 100,
      '--pivote-x': m.brazo.pivote.x,
      '--pivote-y': m.brazo.pivote.y,
      '--aguja-x': m.brazo.aguja.x,
      '--aguja-y': m.brazo.aguja.y,
      '--funda-escala': m.funda.escala,
    };
    for (const [nombre, valor] of Object.entries(variables))
      el.style.setProperty(nombre, String(valor));
  }, [m]);

  useImperativeHandle(ref, () => {
    const escribir = (el: HTMLElement | null, transform: string) => {
      if (!el || ultimos.current.get(el) === transform) return;
      ultimos.current.set(el, transform);
      el.style.transform = transform;
    };
    const diametroDisco = 2 * m.disco.radio;
    const diametroFunda = diametroDisco * m.funda.escala;
    // Distancia (en el lienzo) que recorre el disco para entrar en la funda,
    // y la que recorre la funda para salir de escena por la izquierda.
    const haciaFunda = m.funda.separacion * diametroFunda;
    const haciaFuera =
      m.centro.x - haciaFunda + diametroFunda / 2 - m.recorte.x + 24;

    return {
      pintar(estado) {
        escribir(plato.current, `rotate(${estado.anguloPlato.toFixed(2)}deg)`);
        escribir(
          discoGiro.current,
          `rotate(${estado.anguloDisco.toFixed(2)}deg)`,
        );

        const pos = posicionesCambio(estado.disco.cambio);
        const desplazamientoDisco =
          pos.disco * haciaFunda +
          (pos.disco === 1 ? pos.funda * haciaFuera : 0);
        escribir(
          discoMovil.current,
          `translateX(${((-desplazamientoDisco / diametroDisco) * 100).toFixed(3)}%)`,
        );
        const desplazamientoFunda =
          haciaFunda + (pos.fundaVisible ? pos.funda : 1) * haciaFuera;
        escribir(
          funda.current,
          `translateX(${((-desplazamientoFunda / diametroFunda) * 100).toFixed(3)}%)`,
        );

        const e = suavizar(estado.brazo.elevacion);
        const giro = `rotate(${estado.brazo.angulo.toFixed(3)}deg) scale(${(1 + (m.brazo.escalaLevantado - 1) * e).toFixed(4)})`;
        escribir(brazo.current, giro);
        // Luz desde arriba a la izquierda: al levantarse, la sombra se separa hacia abajo a la derecha.
        escribir(
          sombra.current,
          `translate(${(0.35 + 1.1 * e).toFixed(3)}%, ${(0.5 + 1.4 * e).toFixed(3)}%) ${giro}`,
        );
      },
      aLienzo(clientX, clientY) {
        const caja = lienzo.current?.getBoundingClientRect();
        if (!caja || caja.width === 0) return null;
        return {
          x: ((clientX - caja.left) / caja.width) * m.lienzo,
          y: ((clientY - caja.top) / caja.height) * m.lienzo,
        };
      },
    };
  }, [m]);

  return (
    <div ref={escena} className="tocadiscos-escena" aria-hidden="true">
      <div ref={lienzo} className="tocadiscos-lienzo">
        {/* eslint-disable @next/next/no-img-element -- capas fijas del tema, sin estilos en línea */}
        <img
          src={m.capas.base}
          alt=""
          className="tocadiscos-capa"
          draggable={false}
        />
        <div className="tocadiscos-circulo-plato">
          <img
            ref={plato}
            src={m.capas.plato}
            alt=""
            className="tocadiscos-giratorio size-full"
            draggable={false}
          />
        </div>
        <div
          ref={discoMovil}
          className="tocadiscos-circulo-disco tocadiscos-giratorio"
        >
          <div
            ref={discoGiro}
            key={fundido ? (disco?.portadaUrl ?? 'vacio') : 'disco'}
            className={`tocadiscos-giratorio size-full ${fundido ? 'aparecer-rapido' : ''}`}
          >
            <img
              src={m.capas.disco}
              alt=""
              className="size-full"
              draggable={false}
            />
            {disco && (
              <div className="tocadiscos-etiqueta">
                <img
                  src={disco.portadaUrl}
                  alt=""
                  className="absolute inset-0 size-full object-cover"
                  draggable={false}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-[6cqi] bg-fondo/55 px-[14cqi] text-center text-texto">
                  <span className="tocadiscos-texto-artista font-sans font-semibold">
                    {recortar(disco.artista, 18)}
                  </span>
                  <span className="tocadiscos-texto-titulo font-display font-bold">
                    {recortar(disco.titulo, 22)}
                  </span>
                </div>
                <div className="tocadiscos-eje" />
              </div>
            )}
          </div>
          {/* Brillo de los surcos: fijo respecto a la luz, no gira con el disco. */}
          <div className="tocadiscos-brillo" />
        </div>
        <div ref={funda} className="tocadiscos-funda tocadiscos-giratorio">
          {disco && (
            <img
              src={disco.portadaUrl}
              alt=""
              className="size-full object-cover"
              draggable={false}
            />
          )}
        </div>
        <img
          ref={sombra}
          src={m.capas.brazo}
          alt=""
          className="tocadiscos-capa tocadiscos-brazo tocadiscos-sombra-brazo"
          draggable={false}
        />
        <div ref={brazo} className="tocadiscos-capa tocadiscos-brazo">
          <img
            src={m.capas.brazo}
            alt=""
            className="size-full"
            draggable={false}
          />
          {asa && <div className="tocadiscos-asa" {...asa} />}
        </div>
        {/* eslint-enable @next/next/no-img-element */}
        {encima}
      </div>
    </div>
  );
}
