import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { unirClases } from './unir-clases';

type PropsCampo = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  /** Etiqueta visible: todo campo tiene una (el texto de ejemplo no la reemplaza). */
  etiqueta: string;
  /** Texto de ayuda debajo del campo. */
  ayuda?: string;
  /** Mensaje de error. Si existe, el campo se marca como inválido y el lector de pantalla lo lee. */
  error?: string;
  /** Oculta la etiqueta a la vista (sigue existiendo para lectores de pantalla). */
  etiquetaOculta?: boolean;
  /** Botón dentro del campo, a la derecha (por ejemplo, ver la contraseña). */
  accion?: ReactNode;
};

export function Campo({
  etiqueta,
  ayuda,
  error,
  etiquetaOculta,
  accion,
  className,
  ...resto
}: PropsCampo) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const idError = `${id}-error`;
  const descritoPor =
    [ayuda && idAyuda, error && idError].filter(Boolean).join(' ') || undefined;

  return (
    <div className={unirClases('flex flex-col gap-2', className)}>
      <label
        htmlFor={id}
        className={unirClases(
          'text-cuerpo font-semibold',
          etiquetaOculta && 'sr-only',
        )}
      >
        {etiqueta}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={descritoPor}
          className={unirClases(
            'h-12 w-full rounded-sm border bg-campo px-4 text-cuerpo text-texto',
            'placeholder:text-texto-secundario',
            'transition-[border-color] duration-200 ease-estandar',
            error
              ? 'border-error'
              : 'border-borde hover:border-texto-secundario',
            Boolean(accion) && 'pr-14',
          )}
          {...resto}
        />
        {accion && (
          <div className="absolute inset-y-0 right-1 flex items-center">
            {accion}
          </div>
        )}
      </div>
      {ayuda && (
        <p id={idAyuda} className="text-cuerpo text-texto-secundario">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} className="text-cuerpo text-error">
          {error}
        </p>
      )}
    </div>
  );
}
