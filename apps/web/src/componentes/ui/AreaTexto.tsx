import { useId, type TextareaHTMLAttributes } from 'react';
import { unirClases } from './unir-clases';

type PropsArea = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  etiquetaOculta?: boolean;
  value: string;
};

/** Campo de varias líneas. Con `maxLength`, muestra cuántos caracteres van. */
export function AreaTexto({
  etiqueta,
  ayuda,
  error,
  etiquetaOculta,
  className,
  rows = 4,
  ...resto
}: PropsArea) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const idError = `${id}-error`;
  return (
    <div className={unirClases('flex flex-col gap-2', className)}>
      <label
        htmlFor={id}
        className={unirClases('font-semibold', etiquetaOculta && 'sr-only')}
      >
        {etiqueta}
      </label>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [ayuda && idAyuda, error && idError].filter(Boolean).join(' ') ||
          undefined
        }
        className={unirClases(
          'w-full resize-y rounded-sm border bg-campo px-4 py-3 text-cuerpo placeholder:text-texto-secundario',
          'transition-[border-color] duration-200 ease-estandar',
          error ? 'border-error' : 'border-borde hover:border-texto-secundario',
        )}
        {...resto}
      />
      <div className="flex justify-between gap-4 text-texto-secundario empty:hidden">
        {ayuda && <p id={idAyuda}>{ayuda}</p>}
        {resto.maxLength && (
          <p aria-hidden="true" className="ml-auto shrink-0 tabular-nums">
            {resto.value.length} / {resto.maxLength}
          </p>
        )}
      </div>
      {error && (
        <p id={idError} className="text-error">
          {error}
        </p>
      )}
    </div>
  );
}
