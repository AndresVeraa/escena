import { useId, type SelectHTMLAttributes } from 'react';
import { IconoBajar } from './iconos';
import { unirClases } from './unir-clases';

type PropsSelector = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  etiqueta: string;
  opciones: readonly { valor: string; texto: string }[];
  error?: string;
  /** Primera opción, la vacía. */
  vacia?: string;
  className?: string;
};

/** Lista de opciones. Empieza vacía, con "Selecciona una opción". */
export function Selector({
  etiqueta,
  opciones,
  error,
  vacia = 'Selecciona una opción',
  className,
  ...resto
}: PropsSelector) {
  const id = useId();
  const idError = `${id}-error`;
  return (
    <div className={unirClases('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-cuerpo font-semibold">
        {etiqueta}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idError : undefined}
          className={unirClases(
            'h-12 w-full appearance-none rounded-sm border bg-campo pr-12 pl-4 text-cuerpo text-texto',
            'transition-[border-color] duration-200 ease-estandar',
            error
              ? 'border-error'
              : 'border-borde hover:border-texto-secundario',
          )}
          {...resto}
        >
          <option value="">{vacia}</option>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
        <IconoBajar className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-texto-secundario" />
      </div>
      {error && (
        <p id={idError} className="text-cuerpo text-error">
          {error}
        </p>
      )}
    </div>
  );
}
