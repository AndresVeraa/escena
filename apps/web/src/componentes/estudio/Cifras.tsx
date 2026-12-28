import type { Cifra, ResumenEstadisticas } from '@escena/tipos';
import { unirClases } from '@/componentes/ui';
import { variacion } from '@/lib/estadisticas';
import { numero } from './partes';

/** Cifras del resumen. Si algo baja se dice en gris, sin alarmar con rojo. */
export function Cifras({
  resumen: r,
  conCambio,
  textoAnterior,
}: {
  resumen: ResumenEstadisticas;
  conCambio: boolean;
  /** "que la semana anterior" */
  textoAnterior: string;
}) {
  const cifras: [string, Cifra][] = [
    ['Escuchas', r.escuchas],
    ['Visitas al perfil', r.visitas],
    ['Seguidores nuevos', r.seguidoresNuevos],
    ['Clics a plataformas', r.clics],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
      {cifras.map(([nombre, c]) => {
        const cambio = conCambio ? variacion(c) : null;
        return (
          <div
            key={nombre}
            className="flex min-w-0 flex-col gap-1 rounded-lg border border-borde bg-superficie p-4"
          >
            <dt className="text-texto-secundario">{nombre}</dt>
            <dd className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-display text-h2 tabular-nums">
                {numero(c.valor)}
              </span>
              {cambio !== null && (
                <span
                  className={unirClases(
                    'font-semibold',
                    cambio > 0 ? 'text-exito' : 'text-texto-secundario',
                  )}
                >
                  <span aria-hidden="true">
                    {cambio > 0 ? '+' : cambio < 0 ? '−' : ''}
                    {Math.abs(cambio)} %
                  </span>
                  <span className="sr-only">
                    {cambio === 0
                      ? `, igual ${textoAnterior}`
                      : `, ${Math.abs(cambio)} % ${cambio > 0 ? 'más' : 'menos'} ${textoAnterior}`}
                  </span>
                </span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
