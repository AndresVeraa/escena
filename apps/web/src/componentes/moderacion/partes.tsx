import {
  NOMBRES_MOTIVO,
  type AccionRegistrada,
  type MedidaTomada,
  type ResumenCaso,
} from '@escena/tipos';
import { IconoAlerta } from '@/componentes/ui';
import { fechaCorta, haceCuanto } from '@/lib/fechas';

/** Lo que se le hizo a la cuenta, en palabras. */
export const NOMBRE_MEDIDA: Record<MedidaTomada['tipo'], string> = {
  ocultar: 'Contenido oculto',
  explicito: 'Marcado como explícito',
  advertir: 'Advertencia',
  suspender: 'Suspensión',
};
const ESTADO_MEDIDA: Record<MedidaTomada['estado'], string> = {
  vigente: 'Vigente',
  cumplida: 'Cumplida',
  levantada: 'Levantada tras apelar',
};

export function Medida({ medida: m }: { medida: MedidaTomada }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-semibold">
        {NOMBRE_MEDIDA[m.tipo]}
        {m.tipo === 'suspender' &&
          (m.hasta ? ` hasta el ${fechaCorta(m.hasta)}` : ' indefinida')}
      </p>
      <p className="text-texto-secundario">
        {ESTADO_MEDIDA[m.estado]} · {NOMBRES_MOTIVO[m.motivo]} ·{' '}
        {fechaCorta(m.fecha)}
      </p>
      <p className="break-words">{m.explicacion}</p>
    </div>
  );
}

export function Urgente() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-error px-2.5 py-0.5 text-leyenda font-bold text-error">
      <IconoAlerta className="size-4" />
      Urgente
    </span>
  );
}

export const motivosDe = (c: Pick<ResumenCaso, 'motivos'>): string =>
  c.motivos.map((m) => NOMBRES_MOTIVO[m]).join(' · ');

export function ListaAcciones({
  acciones,
  conCaso = true,
}: {
  acciones: AccionRegistrada[];
  conCaso?: boolean;
}) {
  return (
    <ol className="divide-y divide-borde">
      {acciones.map((a) => (
        <li key={a.id} className="flex flex-col gap-0.5 py-3">
          <p>
            <strong className="font-semibold">{a.quien}</strong> · {a.accion}
            {conCaso && a.caso !== null && ` (caso #${a.caso})`}
          </p>
          {a.detalle && (
            <p className="break-words text-texto-secundario">{a.detalle}</p>
          )}
          {a.nota && <p className="break-words">Nota: {a.nota}</p>}
          <p className="text-leyenda text-texto-secundario">
            <time dateTime={a.fecha}>{haceCuanto(a.fecha)}</time>
          </p>
        </li>
      ))}
    </ol>
  );
}
