import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { unirClases } from './unir-clases';

type PropsCasilla = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id' | 'type'
> & {
  /** Texto de la casilla. Puede incluir enlaces (por ejemplo, a la política de privacidad). */
  children: ReactNode;
  error?: string;
};

/**
 * Casilla de verificación. Las de consentimiento empiezan SIN marcar:
 * no se le pasa `defaultChecked` ni `checked` en true al crearla.
 * Toda la fila (al menos 44 px de alto) es área táctil.
 */
export function Casilla({
  children,
  error,
  className,
  ...resto
}: PropsCasilla) {
  const id = useId();
  const idError = `${id}-error`;
  return (
    <div className={unirClases('flex flex-col gap-1', className)}>
      <div className="flex min-h-11 items-start gap-3">
        {/* También es <label>: los 44 px alrededor de la casilla responden al toque. */}
        <label
          htmlFor={id}
          className="relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center"
        >
          <input
            id={id}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? idError : undefined}
            className={unirClases(
              'peer size-6 cursor-pointer appearance-none rounded-[6px] border-2 bg-transparent',
              'transition-[background-color,border-color] duration-200 ease-estandar',
              'checked:border-accion checked:bg-accion',
              error ? 'border-error' : 'border-texto-secundario',
            )}
            {...resto}
          />
          {/* Marca de verificación: solo se ve cuando la casilla está marcada. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="pointer-events-none absolute size-4 text-sobre-accion opacity-0 peer-checked:opacity-100"
          >
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </label>
        <label
          htmlFor={id}
          className="cursor-pointer py-[10px] text-cuerpo text-texto-secundario"
        >
          {children}
        </label>
      </div>
      {error && (
        <p id={idError} className="pl-14 text-cuerpo text-error">
          {error}
        </p>
      )}
    </div>
  );
}
