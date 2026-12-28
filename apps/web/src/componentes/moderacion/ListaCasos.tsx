import Link from 'next/link';
import { NOMBRES_TIPO, type ResumenCaso } from '@escena/tipos';
import { haceCuanto } from '@/lib/fechas';
import { motivosDe, Urgente } from './partes';

export function ListaCasos({
  casos,
  actual,
}: {
  casos: ResumenCaso[];
  actual?: string;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {casos.map((c) => (
        <li key={c.id}>
          <Link
            href={`/moderacion/casos/${c.id}`}
            aria-current={c.id === actual ? 'true' : undefined}
            className="flex flex-col gap-2 rounded-lg border border-borde bg-superficie p-4 transition-colors duration-200 hover:bg-texto/12 aria-[current=true]:border-accion"
          >
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <strong className="font-semibold">
                {NOMBRES_TIPO[c.tipo]}
                <span className="sr-only">, caso</span>{' '}
                <span className="text-texto-secundario">#{c.numero}</span>
              </strong>
              {c.urgente && <Urgente />}
            </span>
            <span>{motivosDe(c)}</span>
            <span className="line-clamp-2 break-words text-texto-secundario">
              {c.extracto || 'Sin texto'}
            </span>
            <span className="text-leyenda text-texto-secundario">
              {c.reportes} {c.reportes === 1 ? 'reporte' : 'reportes'}
              {c.autor && ` · @${c.autor}`} · {haceCuanto(c.fecha)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
