'use client';

import {
  useId,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { recortar } from '../tocadiscos/geometria';
import { rodillos } from './cinta';
import { cajaDeTecla, type ManifiestoCasete } from './manifiesto';
import {
  posicionesCambio,
  TECLAS,
  type EstadoCasete,
  type FormatoCasete,
  type Tecla,
} from './motor';

/** Lo que se dibuja de un casete: un lanzamiento completo. */
export type MetaCasete = {
  titulo: string;
  artista: string;
  formato: FormatoCasete;
  /** 2 en los álbumes (lado A y B, con auto-reverse). */
  lados: number;
};

export type PintorCasete = { pintar: (estado: EstadoCasete) => void };

type Props = {
  manifiesto: ManifiestoCasete;
  casete: MetaCasete | null;
  ref?: Ref<PintorCasete>;
  /** Con "reducir movimiento": el casete nuevo aparece con un fundido. */
  fundido?: boolean;
  /** Dibujo extra encima, en coordenadas del lienzo (lo usa el calibrador). */
  encima?: ReactNode;
};

/** Íconos de las teclas, dibujados en un cuadro de 32 centrado en 0. */
const ICONOS: Record<Tecla, string> = {
  expulsar: 'M-12 2 0 -12 12 2ZM-12 6H12V11H-12Z',
  retroceder: 'M16 -9 2 0 16 9ZM2 -9 -12 0 2 9Z',
  reproducir: 'M-8 -11 12 0-8 11Z',
  adelantar: 'M-16 -9 -2 0-16 9ZM-2 -9 12 0-2 9Z',
  detener: 'M-10 -10H10V10H-10Z',
  pausa: 'M-10 -11H-3V11H-10ZM3 -11H10V11H3Z',
};

/** En eje-carrete.webp el radio exterior mide 193 de 401 px: lado de la imagen / radio. */
const EJE_RELATIVO = 401 / 193;

/** Las piezas del casete que se mueven. */
type PiezasCasete = {
  grupo: SVGGElement | null;
  rollos: (SVGCircleElement | null)[];
  ejes: (SVGImageElement | null)[];
};

/**
 * Casetera por capas, en tres pisos con el mismo lienzo:
 * 1. El aparato, fijo: caras de los medidores · agujas · cifras del contador ·
 *    cuerpo (con el hueco de la puerta oscuro) · teclas.
 * 2. La puerta, que se inclina hacia adelante sobre su bisagra de abajo (rotateX con
 *    perspectiva) y lleva el casete adentro: rollos · ejes · casete y etiqueta ·
 *    acrílico de la ventana · puerta.
 * 3. Lo que agregue el calibrador.
 * Todo se anima con transform escrito por CSSOM (compatible con la CSP estricta).
 */
export function EscenaCasete({
  manifiesto: m,
  casete,
  ref,
  fundido,
  encima,
}: Props) {
  const id = useId().replace(/:/g, '');
  const piezas = useRef<PiezasCasete>({ grupo: null, rollos: [], ejes: [] });
  const puerta = useRef<SVGSVGElement>(null);
  const teclas = useRef<Partial<Record<Tecla, SVGGElement | null>>>({});
  const sombras = useRef<Partial<Record<Tecla, SVGRectElement | null>>>({});
  const agujas = useRef<(SVGImageElement | null)[]>([]);
  const cifras = useRef<(SVGGElement | null)[]>([]);
  const flechas = useRef<(SVGPathElement | null)[]>([]);
  const ultimos = useRef(new Map<Element, string>());

  useImperativeHandle(ref, () => {
    const { carretes: c, teclas: t, medidores: med, contador: cont } = m;
    const escribir = (
      el: Element | null | undefined,
      propiedad: 'transform' | 'opacity' | 'transformOrigin',
      valor: string,
    ) => {
      if (!(el instanceof SVGElement)) return;
      const clave = `${propiedad}:${valor}`;
      if (ultimos.current.get(el) === clave) return;
      ultimos.current.set(el, clave);
      el.style[propiedad] = valor;
    };
    const alrededor = (x: number, y: number, giro: string) =>
      `translate(${x}px, ${y}px) ${giro} translate(${-x}px, ${-y}px)`;
    const centros = [c.izquierdo, c.derecho];
    const pivotes = [0, 1].map((i) => ({
      x: med.pivote.x + i * med.separacion,
      y: med.pivote.y,
    }));
    // La bisagra: el borde de abajo de la puerta, en porcentaje de la escena.
    const bisagra = `${(((m.puerta.x + m.puerta.ancho / 2 - m.recorte.x) / m.recorte.ancho) * 100).toFixed(3)}% ${(((m.puerta.y + m.puerta.alto - m.recorte.y) / m.recorte.alto) * 100).toFixed(3)}%`;
    // Al salir, el casete sube hasta perderse por arriba de la escena.
    const salida = m.casete.y + m.casete.alto - m.recorte.y + 20;

    return {
      pintar(e) {
        const lleno = c.rollo.lleno[e.casete.formato];
        const area = lleno ** 2 - c.rollo.eje ** 2;
        const radios = [
          Math.sqrt(c.rollo.eje ** 2 + (1 - e.x) * area),
          Math.sqrt(c.rollo.eje ** 2 + e.x * area),
        ];
        const angulos = [e.carretes.izquierdo, e.carretes.derecho];

        // Cambio de casete: la puerta se inclina hacia adelante y el casete sale.
        const pos = posicionesCambio(e.casete.cambio);
        const p = puerta.current;
        escribir(p, 'transformOrigin', bisagra);
        if (p && pos.puerta > 0) {
          // La perspectiva va en píxeles de pantalla: se escala con el tamaño de la escena.
          const escala = p.clientWidth / m.recorte.ancho || 1;
          const distancia = Math.round(m.puerta.perspectiva * escala);
          // Negativo: la parte de arriba viene hacia quien mira.
          const angulo = (-pos.puerta * m.puerta.angulo).toFixed(2);
          escribir(
            p,
            'transform',
            `perspective(${distancia}px) rotateX(${angulo}deg)`,
          );
        } else {
          escribir(p, 'transform', 'none');
        }
        escribir(
          piezas.current.grupo,
          'transform',
          `translate(0px, ${(-pos.casete * salida).toFixed(2)}px)`,
        );
        centros.forEach((centro, i) => {
          const escala = (radios[i]! / c.rollo.lleno.normal).toFixed(4);
          escribir(
            piezas.current.rollos[i],
            'transform',
            alrededor(centro.x, centro.y, `scale(${escala})`),
          );
          escribir(
            piezas.current.ejes[i],
            'transform',
            alrededor(
              centro.x,
              centro.y,
              `rotate(${angulos[i]!.toFixed(2)}deg)`,
            ),
          );
        });

        // Teclas: bajan y se oscurecen un poco al hundirse.
        for (const tecla of TECLAS) {
          const h = e.teclas[tecla];
          escribir(
            teclas.current[tecla],
            'transform',
            `translate(0px, ${(h * t.hundimiento).toFixed(2)}px)`,
          );
          escribir(sombras.current[tecla], 'opacity', (h * 0.28).toFixed(3));
        }

        // Medidores: la aguja reposa a la izquierda y sube hacia la derecha.
        pivotes.forEach((punto, i) => {
          const angulo = -med.angulo + 2 * med.angulo * e.agujas[i]!;
          escribir(
            agujas.current[i],
            'transform',
            alrededor(punto.x, punto.y, `rotate(${angulo.toFixed(2)}deg)`),
          );
        });

        // Contador: cada rueda muestra su cifra y rueda entre una y otra.
        rodillos(e.contador).forEach((n, i) =>
          escribir(
            cifras.current[i],
            'transform',
            `translate(0px, ${(-n * cont.alto).toFixed(2)}px)`,
          ),
        );

        // Auto-reverse: la flecha encendida marca el sentido de la cinta.
        flechas.current.forEach((f, i) =>
          escribir(f, 'opacity', i === e.lado ? '1' : '0.25'),
        );
      },
    };
  }, [m]);

  const { teclas: t, medidores: med, contador: cont, capas, recorte: r } = m;
  const anchoRueda = cont.ancho / 3;
  const viewBox = `${r.x} ${r.y} ${r.ancho} ${r.alto}`;
  const ventana = m.ventana;

  return (
    <div className="relative select-none" aria-hidden="true">
      {/* 1. El aparato. */}
      <svg viewBox={viewBox} className="block h-auto w-full">
        <defs>
          <clipPath id={`${id}-contador`}>
            <rect x={cont.x} y={cont.y} width={cont.ancho} height={cont.alto} />
          </clipPath>
        </defs>

        {/* Caras de los medidores y sus agujas. */}
        {[0, 1].map((i) => (
          <g key={i}>
            <image
              href={capas.caraMedidor.url}
              x={capas.caraMedidor.x + i * med.separacion}
              y={capas.caraMedidor.y}
              width={capas.caraMedidor.ancho}
              height={capas.caraMedidor.alto}
            />
            <image
              ref={(el) => {
                agujas.current[i] = el;
              }}
              href={capas.agujaMedidor.url}
              x={capas.agujaMedidor.x + i * med.separacion}
              y={capas.agujaMedidor.y}
              width={capas.agujaMedidor.ancho}
              height={capas.agujaMedidor.alto}
            />
          </g>
        ))}

        {/* Ruedas del contador mecánico. */}
        <g clipPath={`url(#${id}-contador)`}>
          <rect
            x={cont.x}
            y={cont.y}
            width={cont.ancho}
            height={cont.alto}
            fill="#0d0e10"
          />
          {[0, 1, 2].map((rueda) => {
            const x = cont.x + rueda * anchoRueda;
            return (
              <g key={rueda}>
                <rect
                  x={x + 1.5}
                  y={cont.y}
                  width={anchoRueda - 3}
                  height={cont.alto}
                  fill="#1b1c1f"
                />
                <g
                  ref={(el) => {
                    cifras.current[rueda] = el;
                  }}
                >
                  {/* 0 a 9 y otra vez 0, para que el 9 ruede hasta el 0. */}
                  {Array.from({ length: 11 }, (_, n) => (
                    <text
                      key={n}
                      x={x + anchoRueda / 2}
                      y={cont.y + n * cont.alto + cont.alto * 0.76}
                      textAnchor="middle"
                      fontSize={cont.alto * 0.7}
                      className="font-display font-semibold"
                      fill="#f4f1ea"
                    >
                      {n % 10}
                    </text>
                  ))}
                </g>
              </g>
            );
          })}
          {/* Sombra arriba y abajo: las cifras parecen ruedas. */}
          <rect
            x={cont.x}
            y={cont.y}
            width={cont.ancho}
            height={cont.alto * 0.2}
            fill="#000000"
            fillOpacity="0.45"
          />
          <rect
            x={cont.x}
            y={cont.y + cont.alto * 0.8}
            width={cont.ancho}
            height={cont.alto * 0.2}
            fill="#000000"
            fillOpacity="0.45"
          />
        </g>

        {/* Cuerpo, con el hueco de la puerta oscuro. */}
        <image
          href={capas.cuerpo.url}
          x={capas.cuerpo.x}
          y={capas.cuerpo.y}
          width={capas.cuerpo.ancho}
          height={capas.cuerpo.alto}
        />

        {/* Teclas, encima del cuerpo. */}
        {TECLAS.map((tecla, i) => {
          const caja = cajaDeTecla(m, i);
          const hueco = t.huecos[i]!;
          return (
            <g
              key={tecla}
              ref={(el) => {
                teclas.current[tecla] = el;
              }}
            >
              <image
                href={capas.tecla.url}
                x={caja.x}
                y={caja.y}
                width={caja.ancho}
                height={caja.alto}
                preserveAspectRatio="none"
              />
              <path
                d={ICONOS[tecla]}
                transform={`translate(${caja.centro} ${t.icono.y}) scale(${t.icono.tamano / 32})`}
                fill="#2a2c30"
              />
              <rect
                ref={(el) => {
                  sombras.current[tecla] = el;
                }}
                x={hueco.x - t.margen}
                y={t.y}
                width={hueco.ancho + 2 * t.margen}
                height={t.alto}
                rx="3"
                fill="#000000"
                className="opacity-0"
              />
            </g>
          );
        })}

        {/* Auto-reverse (solo en casetes de dos lados): ▶ lado A, ◀ lado B. */}
        {casete?.lados === 2 &&
          [
            `M${cont.x + cont.ancho / 2 + 5} ${cont.y - 20}l11 6-11 6Z`,
            `M${cont.x + cont.ancho / 2 - 5} ${cont.y - 20}l-11 6 11 6Z`,
          ].map((d, i) => (
            <path
              key={d}
              ref={(el) => {
                flechas.current[i] = el;
              }}
              d={d}
              fill="#f2b705"
            />
          ))}
      </svg>

      {/* 2. La puerta con el casete adentro; gira sobre su bisagra. */}
      <svg
        ref={puerta}
        viewBox={viewBox}
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={`${id}-acrilico`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="0.34" stopColor="#ffffff" stopOpacity="0.03" />
            <stop offset="0.35" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <g
          ref={(el) => {
            piezas.current.grupo = el;
          }}
        >
          <g
            key={fundido ? `${casete?.titulo}·${casete?.artista}` : 'casete'}
            className={fundido ? 'aparecer-rapido' : undefined}
          >
            {casete && <Casete m={m} casete={casete} piezas={piezas} />}
          </g>
        </g>
        {/* Acrílico ahumado de la ventana, con un reflejo fijo. */}
        <rect
          x={ventana.x}
          y={ventana.y}
          width={ventana.ancho}
          height={ventana.alto}
          fill="#0b0d10"
          fillOpacity="0.16"
        />
        <rect
          x={ventana.x}
          y={ventana.y}
          width={ventana.ancho}
          height={ventana.alto}
          fill={`url(#${id}-acrilico)`}
        />
        <image
          href={capas.puerta.url}
          x={m.puerta.x}
          y={m.puerta.y}
          width={m.puerta.ancho}
          height={m.puerta.alto}
        />
      </svg>

      {/* 3. Guías del calibrador. */}
      {encima && (
        <svg
          viewBox={viewBox}
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {encima}
        </svg>
      )}
    </div>
  );
}

/**
 * Un casete: rollos de cinta y ejes (se ven por la ventana y los huecos), la
 * carcasa y la etiqueta con el nombre del lanzamiento escrito a mano (Caveat).
 */
function Casete({
  m,
  casete,
  piezas,
}: {
  m: ManifiestoCasete;
  casete: MetaCasete;
  /** Las piezas se registran solo al montar (nunca se leen al dibujar). */
  piezas: RefObject<PiezasCasete>;
}) {
  const { carretes: c, capas, etiqueta: et } = m;
  const centros = [c.izquierdo, c.derecho];
  const ladoEje = c.radioEje * EJE_RELATIVO;
  const centroEtiqueta = et.x + et.ancho / 2;
  return (
    <g>
      {/* Interior oscuro, detrás de la ventana y de los huecos de los ejes. */}
      <rect
        x={m.casete.x + 4}
        y={m.casete.y + 4}
        width={m.casete.ancho - 8}
        height={m.casete.alto - 8}
        fill="#0d0d0f"
      />
      {centros.map((centro, i) => (
        <circle
          key={i}
          ref={(el) => {
            piezas.current.rollos[i] = el;
          }}
          cx={centro.x}
          cy={centro.y}
          r={c.rollo.lleno.normal}
          fill="#33200f"
          stroke="#4a2f19"
          strokeWidth="1.5"
        />
      ))}
      {centros.map((centro, i) => (
        <image
          key={i}
          ref={(el) => {
            piezas.current.ejes[i] = el;
          }}
          href={capas.ejeCarrete.url}
          x={centro.x - ladoEje / 2}
          y={centro.y - ladoEje / 2}
          width={ladoEje}
          height={ladoEje}
        />
      ))}
      <image
        href={capas.casete.url}
        x={capas.casete.x}
        y={capas.casete.y}
        width={capas.casete.ancho}
        height={capas.casete.alto}
      />
      {/* Etiqueta escrita a mano, con tinta azul. */}
      <text
        x={centroEtiqueta}
        y={et.titulo.y}
        textAnchor="middle"
        fontSize={et.titulo.tamano}
        className="font-acento font-semibold"
        fill="#1f2a44"
      >
        {recortar(casete.titulo, 26)}
      </text>
      <text
        x={centroEtiqueta}
        y={et.artista.y}
        textAnchor="middle"
        fontSize={et.artista.tamano}
        className="font-acento"
        fill="#2e3a57"
      >
        {recortar(casete.artista, 34)}
      </text>
    </g>
  );
}
