import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  detalleCasoSchema,
  listaCasosSchema,
  NOMBRES_TIPO,
} from '@escena/tipos';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { Caso } from '@/componentes/moderacion/Caso';
import { ListaCasos } from '@/componentes/moderacion/ListaCasos';
import { motivosDe, Urgente } from '@/componentes/moderacion/partes';
import { pedirPanel } from '@/lib/panel';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Caso' };

export default async function PaginaCaso({
  params,
}: PageProps<'/moderacion/casos/[id]'>) {
  const { id } = await params;
  const cola = await pedirPanel('/casos', listaCasosSchema);
  const caso = await pedirApi(
    `/moderacion/casos/${encodeURIComponent(id)}`,
    detalleCasoSchema,
  );
  if (!caso) notFound();
  return (
    <PaginaEstudio
      volver="/moderacion/casos"
      titulo={`${NOMBRES_TIPO[caso.tipo]} #${caso.numero}`}
      acciones={caso.urgente && <Urgente />}
      detalle={`${motivosDe(caso)}${caso.estado === 'cerrado' ? ' · Caso cerrado' : ''}`}
    >
      <div className="grid items-start gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <nav aria-label="Reportes por revisar" className="hidden xl:block">
          <h2 className="mb-3 text-h3">Por revisar</h2>
          {cola.length === 0 ? (
            <p className="text-texto-secundario">No queda nada.</p>
          ) : (
            <ListaCasos casos={cola.slice(0, 15)} actual={id} />
          )}
        </nav>
        <Caso key={id} caso={caso} />
      </div>
    </PaginaEstudio>
  );
}
