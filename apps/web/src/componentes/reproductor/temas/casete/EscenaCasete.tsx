'use client';

import {
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  type Ref,
  type RefObject,
} from 'react';
import { recortar } from '../tocadiscos/geometria';
import { rodillos } from './cinta';
import type { ManifiestoCasete } from './manifiesto';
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
};

/**
 * Marcas de la escala de un medidor de volumen clásico, en decibeles. La aguja se
 * mueve con la amplitud: la marca de 0 queda al 71% del recorrido.
 */
const MARCAS_DB = [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3];
const fraccionDeDb = (db: number) => Math.min(1, 0.71 * 10 ** (db / 20));

const ICONOS: Record<Tecla, string> = {
  retroceder: 'M16 -9 2 0 16 9ZM2 -9 -12 0 2 9Z',
  reproducir: 'M-8 -11 12 0-8 11Z',
  adelantar: 'M-16 -9 -2 0-16 9ZM-2 -9 12 0-2 9Z',
  detener: 'M-10 -10H10V10H-10Z',
  pausa: 'M-10 -11H-3V11H-10ZM3 -11H10V11H3Z',
};

/**
 * Casete por capas, dibujado en código mientras llegan las ilustraciones realistas.
 * Diseño original: evoca una casetera de los ochenta sin copiar ningún modelo.
 * Solo se anima con transform (escrito por CSSOM, compatible con la CSP estricta).
 */
export function EscenaCasete({ manifiesto: m, casete, ref, fundido }: Props) {
  const id = useId().replace(/:/g, '');
  const carretes = useRef<(SVGGElement | null)[]>([]);
  const rollos = useRef<(SVGCircleElement | null)[]>([]);
  const caseteMovil = useRef<SVGGElement>(null);
  const puerta = useRef<SVGGElement>(null);
  const teclas = useRef<Partial<Record<Tecla, SVGGElement | null>>>({});
  const agujas = useRef<(SVGLineElement | null)[]>([]);
  const cifras = useRef<(SVGGElement | null)[]>([]);
  const flechas = useRef<(SVGPathElement | null)[]>([]);
  const ultimos = useRef(new Map<Element, string>());

  const { carretes: c, teclas: t, medidores: med, contador: cont } = m;
  const altoCifra = cont.alto * 0.8;
  const centros = useMemo(() => [c.izquierdo, c.derecho], [c]);
  // El pivote de cada aguja queda bajo la tapa negra, por debajo de la cara del medidor.
  const pivotes = useMemo(
    () =>
      [med.izquierdo, med.derecho].map((caja) => ({
        x: caja.x + caja.ancho / 2,
        y: caja.y + caja.alto + caja.alto * 0.25,
      })),
    [med],
  );

  useImperativeHandle(ref, () => {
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
    const distanciaSalida = m.casete.y + m.casete.alto - m.recorte.y + 24;

    return {
      pintar(e) {
        // Rollos de cinta y ejes: los rollos crecen y se encogen, los ejes giran.
        const lleno = c.rollo.lleno[e.casete.formato];
        const area = lleno ** 2 - c.rollo.eje ** 2;
        const radios = [
          Math.sqrt(c.rollo.eje ** 2 + (1 - e.x) * area),
          Math.sqrt(c.rollo.eje ** 2 + e.x * area),
        ];
        centros.forEach((centro, i) => {
          const escala = (radios[i]! / c.rollo.lleno.normal).toFixed(4);
          escribir(
            rollos.current[i],
            'transform',
            alrededor(centro.x, centro.y, `scale(${escala})`),
          );
          const angulo = i === 0 ? e.carretes.izquierdo : e.carretes.derecho;
          escribir(
            carretes.current[i],
            'transform',
            alrededor(centro.x, centro.y, `rotate(${angulo.toFixed(2)}deg)`),
          );
        });

        // Cambio de casete: la puerta se inclina hacia afuera y el casete sale por arriba.
        const pos = posicionesCambio(e.casete.cambio);
        const base = m.puerta.y + m.puerta.alto;
        escribir(
          puerta.current,
          'transform',
          `translate(0px, ${(pos.puerta * 18).toFixed(2)}px) ${alrededor(0, base, `scale(1, ${(1 - 0.32 * pos.puerta).toFixed(4)})`)}`,
        );
        // Al abrirse la puerta, el casete salta un poco; luego sale del todo.
        const salto = pos.puerta * 14;
        escribir(
          caseteMovil.current,
          'transform',
          `translate(0px, ${(-salto - pos.casete * distanciaSalida).toFixed(2)}px)`,
        );

        // Teclas: bajan al hundirse.
        for (const tecla of TECLAS)
          escribir(
            teclas.current[tecla],
            'transform',
            `translate(0px, ${(e.teclas[tecla] * t.hundimiento).toFixed(2)}px)`,
          );

        // Medidores.
        pivotes.forEach((p, i) => {
          const angulo = -med.angulo + 2 * med.angulo * e.agujas[i]!;
          escribir(
            agujas.current[i],
            'transform',
            alrededor(p.x, p.y, `rotate(${angulo.toFixed(2)}deg)`),
          );
        });

        // Contador: cada rodillo muestra su cifra (y rueda entre una y otra).
        rodillos(e.contador).forEach((n, i) =>
          escribir(
            cifras.current[i],
            'transform',
            `translate(0px, ${(-n * altoCifra).toFixed(2)}px)`,
          ),
        );

        // Auto-reverse: la flecha encendida marca el sentido de la cinta.
        flechas.current.forEach((f, i) =>
          escribir(f, 'opacity', i === e.lado ? '1' : '0.18'),
        );
      },
    };
  }, [m, c, t, med, centros, pivotes, altoCifra]);

  const r = m.recorte;
  const k = m.casete;
  const ventana = {
    x: k.x + k.ancho * 0.15,
    y: centros[0]!.y - 58,
    ancho: k.ancho * 0.7,
    alto: 116,
  };
  const anchoCifra = cont.ancho / 3;

  return (
    <svg
      viewBox={`${r.x} ${r.y} ${r.ancho} ${r.alto}`}
      className="block h-auto w-full select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-cuerpo`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3d42" />
          <stop offset="0.08" stopColor="#2a2c30" />
          <stop offset="1" stopColor="#16171a" />
        </linearGradient>
        <linearGradient id={`${id}-tecla`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4e6e9" />
          <stop offset="1" stopColor="#9a9ea4" />
        </linearGradient>
        <radialGradient id={`${id}-medidor`} cx="0.5" cy="0.9" r="0.9">
          <stop offset="0" stopColor="#ffe8b0" />
          <stop offset="1" stopColor="#e9cf93" />
        </radialGradient>
        <linearGradient id={`${id}-acrilico`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.03" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.08" />
        </linearGradient>
        <clipPath id={`${id}-ventana`}>
          <rect
            x={ventana.x}
            y={ventana.y}
            width={ventana.ancho}
            height={ventana.alto}
            rx="14"
          />
        </clipPath>
        <clipPath id={`${id}-puerta`}>
          <rect
            x={m.puerta.x}
            y={r.y}
            width={m.puerta.ancho}
            height={m.puerta.y + m.puerta.alto - r.y}
          />
        </clipPath>
        <clipPath id={`${id}-contador`}>
          <rect
            x={cont.x}
            y={cont.y + (cont.alto - altoCifra) / 2}
            width={cont.ancho}
            height={altoCifra}
          />
        </clipPath>
        {[med.izquierdo, med.derecho].map((caja, i) => (
          <clipPath key={i} id={`${id}-medidor-${i}`}>
            <rect
              x={caja.x}
              y={caja.y}
              width={caja.ancho}
              height={caja.alto}
              rx="8"
            />
          </clipPath>
        ))}
      </defs>

      {/* Cuerpo de la casetera. */}
      <rect
        x={r.x}
        y={r.y}
        width={r.ancho}
        height={r.alto}
        rx="36"
        fill={`url(#${id}-cuerpo)`}
      />
      <rect
        x={r.x + 6}
        y={r.y + 6}
        width={r.ancho - 12}
        height={r.alto - 12}
        rx="31"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.06"
        strokeWidth="2"
      />
      {/* Hueco de la puerta. */}
      <rect
        x={m.puerta.x}
        y={m.puerta.y}
        width={m.puerta.ancho}
        height={m.puerta.alto}
        rx="18"
        fill="#08090b"
      />

      {/* Casete (sale por arriba al cambiar de lanzamiento). */}
      <g clipPath={`url(#${id}-puerta)`}>
        <g ref={caseteMovil}>
          <g
            key={fundido ? `${casete?.titulo}·${casete?.artista}` : 'casete'}
            className={fundido ? 'aparecer-rapido' : undefined}
          >
            {casete && (
              <Casete
                m={m}
                id={id}
                casete={casete}
                ventana={ventana}
                centros={centros}
                rollos={rollos}
                carretes={carretes}
              />
            )}
          </g>
        </g>
      </g>

      {/* Puerta de acrílico: se inclina hacia afuera al expulsar. */}
      <g ref={puerta}>
        <rect
          x={m.puerta.x}
          y={m.puerta.y}
          width={m.puerta.ancho}
          height={m.puerta.alto}
          rx="18"
          fill={`url(#${id}-acrilico)`}
          stroke="#4a4e55"
          strokeWidth="6"
        />
        <rect
          x={m.puerta.x + m.puerta.ancho / 2 - 40}
          y={m.puerta.y + m.puerta.alto - 16}
          width="80"
          height="8"
          rx="4"
          fill="#5b6068"
        />
      </g>

      {/* Teclas. */}
      {TECLAS.map((tecla, i) => {
        const x = t.x + i * (t.ancho + t.separacion);
        return (
          <g key={tecla}>
            <rect
              x={x - 4}
              y={t.y - 4}
              width={t.ancho + 8}
              height={t.alto + t.hundimiento + 8}
              rx="12"
              fill="#0b0c0e"
            />
            <g
              ref={(el) => {
                teclas.current[tecla] = el;
              }}
            >
              <rect
                x={x}
                y={t.y}
                width={t.ancho}
                height={t.alto}
                rx="9"
                fill={`url(#${id}-tecla)`}
              />
              <rect
                x={x}
                y={t.y + t.alto - 10}
                width={t.ancho}
                height="10"
                rx="5"
                fill="#000000"
                fillOpacity="0.18"
              />
              <path
                d={ICONOS[tecla]}
                transform={`translate(${x + t.ancho / 2} ${t.y + t.alto / 2 - 3})`}
                fill="#1d1f23"
              />
              {tecla === 'detener' && (
                <path
                  d="M-10 -2H10L0 -14Z"
                  transform={`translate(${x + t.ancho / 2 + 26} ${t.y + t.alto / 2 + 6}) scale(0.6)`}
                  fill="#1d1f23"
                />
              )}
            </g>
          </g>
        );
      })}

      {/* Medidores de aguja. */}
      {[med.izquierdo, med.derecho].map((caja, i) => {
        const p = pivotes[i]!;
        const largo = p.y - caja.y - 18;
        return (
          <g key={i}>
            <rect
              x={caja.x - 6}
              y={caja.y - 6}
              width={caja.ancho + 12}
              height={caja.alto + 12}
              rx="12"
              fill="#0b0c0e"
            />
            <g clipPath={`url(#${id}-medidor-${i})`}>
              <rect
                x={caja.x}
                y={caja.y}
                width={caja.ancho}
                height={caja.alto}
                fill={`url(#${id}-medidor)`}
              />
              {MARCAS_DB.map((db) => {
                const a =
                  ((-med.angulo + 2 * med.angulo * fraccionDeDb(db)) *
                    Math.PI) /
                  180;
                const r1 = largo - 4;
                const r2 = largo - (db === 0 || db === -20 ? 22 : 14);
                return (
                  <line
                    key={db}
                    x1={p.x + r1 * Math.sin(a)}
                    y1={p.y - r1 * Math.cos(a)}
                    x2={p.x + r2 * Math.sin(a)}
                    y2={p.y - r2 * Math.cos(a)}
                    stroke={db > 0 ? '#b4231d' : '#3a2f22'}
                    strokeWidth={db === 0 ? 3.5 : 2.5}
                  />
                );
              })}
              <line
                ref={(el) => {
                  agujas.current[i] = el;
                }}
                x1={p.x}
                y1={p.y}
                x2={p.x}
                y2={p.y - largo}
                stroke="#141414"
                strokeWidth="3"
                strokeLinecap="round"
              />
              {/* Tapa negra sobre el pivote de la aguja. */}
              <rect
                x={caja.x}
                y={caja.y + caja.alto - 26}
                width={caja.ancho}
                height="26"
                fill="#141518"
              />
            </g>
          </g>
        );
      })}

      {/* Auto-reverse: ▶ lado A, ◀ lado B. */}
      {[
        `M${cont.x + cont.ancho / 2 + 10} ${cont.y - 34}l18 10-18 10Z`,
        `M${cont.x + cont.ancho / 2 - 10} ${cont.y - 34}l-18 10 18 10Z`,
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

      {/* Contador mecánico de tres dígitos. */}
      <rect
        x={cont.x - 6}
        y={cont.y - 6}
        width={cont.ancho + 12}
        height={cont.alto + 12}
        rx="8"
        fill="#0b0c0e"
      />
      <g clipPath={`url(#${id}-contador)`}>
        {[0, 1, 2].map((rodillo) => {
          const x = cont.x + rodillo * anchoCifra;
          const y0 = cont.y + (cont.alto - altoCifra) / 2;
          return (
            <g key={rodillo}>
              <rect
                x={x + 2}
                y={y0}
                width={anchoCifra - 4}
                height={altoCifra}
                fill="#1b1c1f"
              />
              <g
                ref={(el) => {
                  cifras.current[rodillo] = el;
                }}
              >
                {Array.from({ length: 11 }, (_, n) => (
                  <text
                    key={n}
                    x={x + anchoCifra / 2}
                    y={y0 + n * altoCifra + altoCifra * 0.78}
                    textAnchor="middle"
                    fontSize={altoCifra * 0.82}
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
        {/* Sombra de los rodillos: parecen cilindros. */}
        <rect
          x={cont.x}
          y={cont.y + (cont.alto - altoCifra) / 2}
          width={cont.ancho}
          height={altoCifra * 0.22}
          fill="#000000"
          fillOpacity="0.35"
        />
      </g>
    </svg>
  );
}

/** El casete: carcasa negra opaca, etiqueta escrita a mano, ventana con los carretes. */
function Casete({
  m,
  id,
  casete,
  ventana,
  centros,
  rollos,
  carretes,
}: {
  m: ManifiestoCasete;
  id: string;
  casete: MetaCasete;
  ventana: { x: number; y: number; ancho: number; alto: number };
  centros: { x: number; y: number }[];
  rollos: RefObject<(SVGCircleElement | null)[]>;
  carretes: RefObject<(SVGGElement | null)[]>;
}) {
  const k = m.casete;
  const { radioEje, rollo } = m.carretes;
  return (
    <g>
      {/* Lo que se ve por la ventana: rollos de cinta café y ejes blancos. */}
      <g clipPath={`url(#${id}-ventana)`}>
        <rect
          x={ventana.x}
          y={ventana.y}
          width={ventana.ancho}
          height={ventana.alto}
          fill="#121214"
        />
        {centros.map((centro, i) => (
          <g key={i}>
            <circle
              ref={(el) => {
                rollos.current[i] = el;
              }}
              cx={centro.x}
              cy={centro.y}
              r={rollo.lleno.normal}
              fill="#3b2516"
              stroke="#5a3a24"
              strokeWidth="2"
            />
            <g
              ref={(el) => {
                carretes.current[i] = el;
              }}
            >
              <circle cx={centro.x} cy={centro.y} r={radioEje} fill="#efede8" />
              <circle
                cx={centro.x}
                cy={centro.y}
                r={radioEje * 0.55}
                fill="#121214"
              />
              {Array.from({ length: 6 }, (_, d) => (
                <rect
                  key={d}
                  x={centro.x - 4}
                  y={centro.y - radioEje * 0.55}
                  width="8"
                  height="10"
                  fill="#efede8"
                  transform={`rotate(${d * 60} ${centro.x} ${centro.y})`}
                />
              ))}
            </g>
          </g>
        ))}
      </g>
      {/* Carcasa con la ventana recortada. */}
      <path
        fillRule="evenodd"
        fill="#1c1c1f"
        d={`M${k.x + 14} ${k.y}h${k.ancho - 28}a14 14 0 0 1 14 14v${k.alto - 28}a14 14 0 0 1-14 14h${-(k.ancho - 28)}a14 14 0 0 1-14-14v${-(k.alto - 28)}a14 14 0 0 1 14-14Z
           M${ventana.x + 14} ${ventana.y}h${ventana.ancho - 28}a14 14 0 0 1 14 14v${ventana.alto - 28}a14 14 0 0 1-14 14h${-(ventana.ancho - 28)}a14 14 0 0 1-14-14v${-(ventana.alto - 28)}a14 14 0 0 1 14-14Z`}
      />
      {/* Etiqueta de papel crema, con la ventana también recortada. */}
      <path
        fillRule="evenodd"
        fill="#efe6d2"
        d={`M${k.x + 22} ${k.y + 16}h${k.ancho - 44}v${ventana.y + ventana.alto + 40 - (k.y + 16)}h${-(k.ancho - 44)}Z
           M${ventana.x - 6} ${ventana.y - 6}h${ventana.ancho + 12}v${ventana.alto + 12}h${-(ventana.ancho + 12)}Z`}
      />
      <text
        x={k.x + 40}
        y={k.y + 78}
        fontSize="54"
        className="font-display font-bold"
        fill="#b4231d"
      >
        A
      </text>
      <text
        x={k.x + k.ancho / 2 + 14}
        y={k.y + 64}
        textAnchor="middle"
        fontSize="40"
        className="font-acento font-semibold"
        fill="#2b2118"
      >
        {recortar(casete.titulo, 26)}
      </text>
      <text
        x={k.x + k.ancho / 2 + 14}
        y={k.y + 98}
        textAnchor="middle"
        fontSize="28"
        className="font-acento"
        fill="#4b3d2f"
      >
        {recortar(casete.artista, 32)}
      </text>
      {/* Parte baja: la boca por donde la cinta toca el cabezal. */}
      <path
        d={`M${k.x + k.ancho * 0.2} ${k.y + k.alto}l${k.ancho * 0.05} ${-k.alto * 0.16}h${k.ancho * 0.5}l${k.ancho * 0.05} ${k.alto * 0.16}Z`}
        fill="#141416"
      />
      {[0.08, 0.92].flatMap((fx) =>
        [0.1, 0.9].map((fy) => (
          <circle
            key={`${fx}-${fy}`}
            cx={k.x + k.ancho * fx}
            cy={k.y + k.alto * fy}
            r="6"
            fill="#3a3a3e"
          />
        )),
      )}
    </g>
  );
}
