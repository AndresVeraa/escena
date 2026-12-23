import { unirClases } from './unir-clases';

type PropsInterruptor = {
  activo: boolean;
  alCambiar: (activo: boolean) => void;
  /** Id del texto que lo nombra. */
  etiquetadoPor: string;
  descritoPor?: string;
  desactivado?: boolean;
};

/** Interruptor de encendido y apagado, con área táctil de 44 px. */
export function Interruptor({
  activo,
  alCambiar,
  etiquetadoPor,
  descritoPor,
  desactivado,
}: PropsInterruptor) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-labelledby={etiquetadoPor}
      aria-describedby={descritoPor}
      disabled={desactivado}
      onClick={() => alCambiar(!activo)}
      className="inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={unirClases(
          'flex h-7 w-12 items-center rounded-full border p-0.5 transition-colors duration-160',
          activo
            ? 'border-accion bg-accion'
            : 'border-texto-secundario bg-superficie',
        )}
      >
        <span
          className={unirClases(
            'size-5 rounded-full transition-transform duration-160',
            activo ? 'translate-x-5 bg-sobre-accion' : 'bg-texto',
          )}
        />
      </span>
    </button>
  );
}
