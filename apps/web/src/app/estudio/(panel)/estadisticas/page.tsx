import type { Metadata } from 'next';
import Link from 'next/link';
import {
  estadisticasSchema,
  NOMBRES_PLATAFORMAS,
  periodoSchema,
  type Periodo,
} from '@escena/tipos';
import { Barras } from '@/componentes/estudio/Barras';
import { Cifras } from '@/componentes/estudio/Cifras';
import { numero, PaginaEstudio, Panel } from '@/componentes/estudio/partes';
import { CLASE_CHIP, IconoPlataforma } from '@/componentes/ui';
import { mesEnPalabras } from '@/lib/calendario';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Estadísticas' };

const PERIODO: Record<Periodo, { texto: string; anterior: string }> = {
  '7': { texto: '7 días', anterior: 'que los 7 días anteriores' },
  '30': { texto: '30 días', anterior: 'que los 30 días anteriores' },
  todo: { texto: 'Todo', anterior: '' },
};
// Los días de la serie ya vienen en hora de Colombia: aquí no se mueven.
const formato = (opciones: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', ...opciones });
const corto = formato({ day: 'numeric', month: 'short' });
const semana = formato({ weekday: 'short' });
const largo = formato({ weekday: 'long', day: 'numeric', month: 'long' });
const mesCorto = formato({ month: 'short' });

export default async function PaginaEstadisticas({
  searchParams,
}: PageProps<'/estudio/estadisticas'>) {
  const leido = periodoSchema.safeParse(await searchParams);
  const periodo = leido.success ? leido.data.periodo : '7';
  const e = await pedirApi(
    `/estudio/estadisticas?periodo=${periodo}`,
    estadisticasSchema,
  );
  if (!e) throw new Error('Las estadísticas no respondieron');
  const mayor = Math.max(...e.canciones.map((c) => c.escuchas), 1);

  return (
    <PaginaEstudio
      titulo="Estadísticas"
      detalle={`${numero(e.seguidores)} ${e.seguidores === 1 ? 'seguidor' : 'seguidores'} en total. Contamos cuántas veces, nunca quién.`}
    >
      <nav aria-label="Periodo" className="flex gap-2">
        {(Object.keys(PERIODO) as Periodo[]).map((p) => (
          <Link
            key={p}
            href={`/estudio/estadisticas?periodo=${p}`}
            scroll={false}
            aria-current={p === periodo ? 'page' : undefined}
            className={CLASE_CHIP}
          >
            {PERIODO[p].texto}
          </Link>
        ))}
      </nav>
      <Cifras
        resumen={e}
        conCambio={periodo !== 'todo'}
        textoAnterior={PERIODO[periodo].anterior}
      />
      <Panel titulo={e.porMes ? 'Escuchas por mes' : 'Escuchas por día'}>
        {e.escuchas.valor === 0 ? (
          <p className="text-texto-secundario">
            Todavía no hay escuchas en este periodo. Comparte tu perfil para que
            empiecen a llegar.
          </p>
        ) : (
          <Barras
            unidad={e.porMes ? 'Mes' : 'Día'}
            barras={e.serie.map((s) => {
              const d = new Date(`${s.desde}T00:00:00Z`);
              return {
                clave: s.desde,
                valor: s.escuchas,
                corto: e.porMes
                  ? mesCorto.format(d)
                  : periodo === '7'
                    ? semana.format(d)
                    : corto.format(d),
                largo: e.porMes
                  ? mesEnPalabras(s.desde.slice(0, 7))
                  : largo.format(d),
              };
            })}
          />
        )}
      </Panel>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel titulo="Lo que más te escuchan">
          {e.canciones.length === 0 ? (
            <p className="text-texto-secundario">Aún no hay datos.</p>
          ) : (
            <ol className="flex flex-col gap-4">
              {e.canciones.map((c, i) => (
                <li key={c.id} className="flex items-center gap-3">
                  <span className="w-5 text-right text-texto-secundario">
                    {i + 1}
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.portadaUrl}
                    alt=""
                    width={48}
                    height={48}
                    className="size-12 rounded-sm object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-3">
                      <span className="truncate font-semibold">{c.titulo}</span>
                      <span className="tabular-nums">
                        {numero(c.escuchas)}
                        <span className="sr-only">
                          {' '}
                          {c.escuchas === 1 ? 'escucha' : 'escuchas'}
                        </span>
                      </span>
                    </span>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 100 4"
                      preserveAspectRatio="none"
                      className="mt-1 h-1.5 w-full rounded-full bg-texto/10"
                    >
                      <rect
                        width={(c.escuchas / mayor) * 100}
                        height="4"
                        className="fill-accion"
                      />
                    </svg>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel
          titulo="A dónde se van a escucharte"
          detalle="Clics en los enlaces de tu perfil."
        >
          {e.plataformas.length === 0 ? (
            <p className="text-texto-secundario">Aún no hay clics.</p>
          ) : (
            <ul className="divide-y divide-borde">
              {e.plataformas.map((p) => (
                <li
                  key={p.plataforma}
                  className="flex min-h-12 items-center gap-3"
                >
                  <IconoPlataforma
                    plataforma={p.plataforma}
                    className="size-5"
                  />
                  <span className="flex-1">
                    {NOMBRES_PLATAFORMAS[p.plataforma]}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {numero(p.clics)}
                    <span className="sr-only"> clics</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </PaginaEstudio>
  );
}
