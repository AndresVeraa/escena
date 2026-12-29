import type { Metadata } from 'next';
import Link from 'next/link';
import { listaCasosSchema, panelModeracionSchema } from '@escena/tipos';
import { numero, PaginaEstudio, Panel } from '@/componentes/estudio/partes';
import { ListaCasos } from '@/componentes/moderacion/ListaCasos';
import { ListaAcciones } from '@/componentes/moderacion/partes';
import { pedirPanel } from '@/lib/panel';

export const metadata: Metadata = { title: 'Panel general' };

export default async function PanelGeneral() {
  const [p, casos] = await Promise.all([
    pedirPanel('/panel', panelModeracionSchema),
    pedirPanel('/casos', listaCasosSchema),
  ]);
  const cifras: [string, number, string?][] = [
    ['Reportes por revisar', p.casos, '/moderacion/casos'],
    ['Apelaciones', p.apelaciones, '/moderacion/apelaciones'],
    ['Creadores por verificar', p.porVerificar, '/moderacion/creadores'],
    ...(p.menores === null
      ? []
      : [
          ['Menores esperando permiso', p.menores, '/moderacion/menores'] as [
            string,
            number,
            string,
          ],
        ]),
    ['Fallas por resolver', p.fallas, '/moderacion/fallas'],
    ['Oyentes', p.oyentes],
    ['Creadores', p.creadores],
    ['Perfiles verificados', p.verificados],
  ];
  return (
    <PaginaEstudio titulo="Panel general">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
        {cifras.map(([nombre, n, href]) => (
          <div
            key={nombre}
            className="relative flex min-w-0 flex-col justify-between gap-1 rounded-lg border border-borde bg-superficie p-4 has-[a:hover]:bg-texto/12"
          >
            <dt className="text-texto-secundario">
              {href ? (
                <Link
                  href={href}
                  className="after:absolute after:inset-0 after:rounded-lg"
                >
                  {nombre}
                </Link>
              ) : (
                nombre
              )}
            </dt>
            <dd className="font-display text-h2 tabular-nums">{numero(n)}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          titulo="Primero esto"
          detalle="Lo urgente va primero; después, lo que más personas reportaron."
        >
          {casos.length === 0 ? (
            <p className="text-texto-secundario">
              No hay reportes por revisar.
            </p>
          ) : (
            <ListaCasos casos={casos.slice(0, 4)} />
          )}
        </Panel>
        <Panel titulo="Actividad reciente">
          {p.actividad.length === 0 ? (
            <p className="text-texto-secundario">Todavía no hay acciones.</p>
          ) : (
            <ListaAcciones acciones={p.actividad} />
          )}
        </Panel>
      </div>
    </PaginaEstudio>
  );
}
