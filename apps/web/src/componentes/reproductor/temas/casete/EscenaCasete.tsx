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

/** Las piezas que se mueven de una copia del casete. */
type PiezasCasete = {
  grupo: SVGGElement | null;
  rollos: (SVGCircleElement | null)[];
  ejes: (SVGImageElement | null)[];
};

/**
 * Casetera por capas (diseno/capas/casete/geometria.md), de atrás hacia adelante:
 * fondo de la puerta · casete (rollos, ejes, carcasa y etiqueta) · acrílico ·
 * medidores · agujas · contador · cuerpo · teclas.
 *
 * El casete se dibuja dos veces: detrás del cuerpo (en su lugar, con las pestañas
 * de la puerta por delante, como en una casetera real) y delante, solo mientras
 * sale o entra. Todo se anima con transform escrito por CSSOM (compatible con la CSP).
 */
export function EscenaCasete({
  manifiesto: m,
  casete,
  ref,
  fundido,
  encima,
}: Props) {
  const id = useId().replace(/:/g, '');
  const copias = useRef<PiezasCasete[]>([
    { grupo: null, rollos: [], ejes: [] },
    { grupo: null, rollos: [], ejes: [] },
  ]);
  const teclas = useRef<Partial<Record<Tecla, SVGGElement | null>>>({});
  const sombras = useRef<Partial<Record<Tecla, SVGRectElement | null>>>({});
  const agujas = useRef<(SVGImageElement | null)[]>([]);
  const cifras = useRef<(SVGGElement | null)[]>([]);
  const flechas = useRef<(SVGPathElement | null)[]>([]);
  const ultimos = useRef(new Map<Element, string>());

  useImperativeHandle(ref, () => {
    const { carretes: c, teclas: t, medidores: med, contador: cont } = m;
    const escribir = (
      el: SVGElement | null | undefined,
      propiedad: 'transform' | 'opacity',
      valor: string,
    ) => {
      if (!el) return;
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
    const centroCasete = {
      x: m.casete.x + m.casete.ancho / 2,
      y: m.casete.y + m.casete.alto / 2,
    };
    // Al salir, el casete sube hasta perderse por arriba del recorte.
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

        // Cambio de casete: salta hacia quien mira, sube y sale; el otro entra igual.
        const pos = posicionesCambio(e.casete.cambio);
        const fuera = e.casete.cambio !== null;
        const crece = 1 + 0.05 * Math.min(1, pos.puerta * 2);
        const movimiento = `translate(0px, ${(-pos.casete * salida).toFixed(2)}px) ${alrededor(centroCasete.x, centroCasete.y, `scale(${crece.toFixed(4)})`)}`;

        copias.current.forEach((copia, n) => {
          // 0: detrás del cuerpo, en su lugar; 1: delante, mientras sale o entra.
          escribir(copia.grupo, 'opacity', (n === 1) === fuera ? '1' : '0');
          escribir(copia.grupo, 'transform', movimiento);
          centros.forEach((centro, i) => {
            const escala = (radios[i]! / c.rollo.lleno.normal).toFixed(4);
            escribir(
              copia.rollos[i],
              'transform',
              alrededor(centro.x, centro.y, `scale(${escala})`),
            );
            escribir(
              copia.ejes[i],
              'transform',
              alrededor(
                centro.x,
                centro.y,
                `rotate(${angulos[i]!.toFixed(2)}deg)`,
              ),
            );
          });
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
        pivotes.forEach((p, i) => {
          const angulo = -med.angulo + 2 * med.angulo * e.agujas[i]!;
          escribir(
            agujas.current[i],
            'transform',
            alrededor(p.x, p.y, `rotate(${angulo.toFixed(2)}deg)`),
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
  const claveFundido = fundido
    ? `${casete?.titulo}·${casete?.artista}`
    : 'casete';
  const casetes = [0, 1].map((n) => (
    <g
      key={n}
      ref={(el) => {
        copias.current[n]!.grupo = el;
      }}
      className={n === 1 ? 'opacity-0' : undefined}
    >
      <g key={claveFundido} className={fundido ? 'aparecer-rapido' : undefined}>
        {casete && <Casete m={m} casete={casete} copias={copias} n={n} />}
      </g>
    </g>
  ));

  return (
    <svg
      viewBox={`${r.x} ${r.y} ${r.ancho} ${r.alto}`}
      className="block h-auto w-full select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-acrilico`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.14" />
          <stop offset="0.34" stopColor="#ffffff" stopOpacity="0.03" />
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.05" />
        </linearGradient>
        <clipPath id={`${id}-contador`}>
          <rect x={cont.x} y={cont.y} width={cont.ancho} height={cont.alto} />
        </clipPath>
      </defs>

      {/* 1. Fondo oscuro de la puerta. */}
      <rect
        x={m.puerta.x}
        y={m.puerta.y}
        width={m.puerta.ancho}
        height={m.puerta.alto}
        fill="#050506"
      />

      {/* 2–4. El casete en su lugar. */}
      {casetes[0]}

      {/* 5. Acrílico ahumado con un reflejo fijo. */}
      <rect
        x={m.puerta.x}
        y={m.puerta.y}
        width={m.puerta.ancho}
        height={m.puerta.alto}
        fill="#0b0d10"
        fillOpacity="0.16"
      />
      <rect
        x={m.puerta.x}
        y={m.puerta.y}
        width={m.puerta.ancho}
        height={m.puerta.alto}
        fill={`url(#${id}-acrilico)`}
      />

      {/* 6–7. Caras de los medidores y sus agujas. */}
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

      {/* 8. Ruedas del contador mecánico. */}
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

      {/* 9. Cuerpo. */}
      <image
        href={capas.cuerpo.url}
        x={capas.cuerpo.x}
        y={capas.cuerpo.y}
        width={capas.cuerpo.ancho}
        height={capas.cuerpo.alto}
      />

      {/* 10. Teclas, encima del cuerpo. */}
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

      {/* El casete mientras sale o entra, delante del cuerpo. */}
      {casetes[1]}

      {encima}
    </svg>
  );
}

/**
 * Un casete: rollos de cinta y ejes (se ven por la ventana y los huecos), la
 * carcasa y la etiqueta con el nombre del lanzamiento escrito a mano (Caveat).
 */
function Casete({
  m,
  casete,
  copias,
  n,
}: {
  m: ManifiestoCasete;
  casete: MetaCasete;
  /** Las piezas de cada copia; se registran solo al montar (nunca se leen al dibujar). */
  copias: RefObject<PiezasCasete[]>;
  n: number;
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
            copias.current[n]!.rollos[i] = el;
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
            copias.current[n]!.ejes[i] = el;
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
