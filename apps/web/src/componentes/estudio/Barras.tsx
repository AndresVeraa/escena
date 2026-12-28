'use client';

import { useState } from 'react';
import { unirClases } from '@/componentes/ui';
import { topeRedondo } from '@/lib/estadisticas';
import { numero } from './partes';

export type Barra = {
  clave: string;
  corto: string;
  largo: string;
  valor: number;
};

const ANCHO = 600;
const ALTO = 180;

/**
 * Escuchas por día o por mes. Una sola serie, en el amarillo de Escena. Al pasar o tocar
 * una barra se lee su valor arriba; con teclado o lector de pantalla está la tabla.
 */
export function Barras({
  barras,
  unidad,
}: {
  barras: Barra[];
  unidad: string;
}) {
  const [elegida, setElegida] = useState<number | null>(null);
  const tope = topeRedondo(Math.max(...barras.map((b) => b.valor), 0));
  const paso = ANCHO / Math.max(barras.length, 1);
  const grueso = Math.min(paso - 2, 36);
  const cada = Math.ceil(barras.length / 7);
  const b = elegida === null ? null : barras[elegida];

  return (
    <figure className="flex flex-col gap-3">
      <p aria-hidden="true" className="min-h-6 text-texto-secundario">
        {b ? (
          <>
            {b.largo}: <strong className="text-texto">{numero(b.valor)}</strong>
          </>
        ) : (
          'Pasa por una barra o tócala para ver su número.'
        )}
      </p>
      <div aria-hidden="true" className="flex gap-3">
        <div className="flex h-45 flex-col justify-between text-right text-leyenda text-texto-secundario tabular-nums">
          <span>{numero(tope)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${ANCHO} ${ALTO}`}
            preserveAspectRatio="none"
            className="h-45 w-full"
            onPointerLeave={() => setElegida(null)}
          >
            {[0, 0.5, 1].map((y) => (
              <line
                key={y}
                x1="0"
                x2={ANCHO}
                y1={Math.min(Math.max(y * ALTO, 0.5), ALTO - 0.5)}
                y2={Math.min(Math.max(y * ALTO, 0.5), ALTO - 0.5)}
                className="stroke-borde"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {barras.map((x, i) => {
              const alto =
                x.valor > 0 ? Math.max((x.valor / tope) * ALTO, 3) : 0;
              return (
                <g
                  key={x.clave}
                  onPointerEnter={() => setElegida(i)}
                  onPointerDown={() => setElegida(i)}
                >
                  <rect
                    x={i * paso}
                    width={paso}
                    height={ALTO}
                    fill="transparent"
                  />
                  <rect
                    x={i * paso + (paso - grueso) / 2}
                    y={ALTO - alto}
                    width={grueso}
                    height={alto}
                    rx={Math.min(4, grueso / 3)}
                    className={unirClases(
                      'fill-accion',
                      elegida !== null && elegida !== i && 'opacity-50',
                    )}
                  />
                </g>
              );
            })}
          </svg>
          <div className="mt-2 flex text-leyenda text-texto-secundario">
            {barras.map((x, i) => (
              <span
                key={x.clave}
                className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap"
              >
                {i % cada === 0 ? x.corto : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold">
          Ver como tabla
        </summary>
        <div
          className="max-h-80 overflow-y-auto"
          tabIndex={0}
          role="group"
          aria-label="Tabla de escuchas"
        >
          <table className="w-full max-w-md text-left">
            <thead>
              <tr>
                <th scope="col" className="py-2">
                  {unidad}
                </th>
                <th scope="col" className="py-2 text-right">
                  Escuchas
                </th>
              </tr>
            </thead>
            <tbody>
              {barras.map((x) => (
                <tr key={x.clave} className="border-t border-borde">
                  <th scope="row" className="py-2 font-normal">
                    {x.largo}
                  </th>
                  <td className="py-2 text-right tabular-nums">
                    {numero(x.valor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
