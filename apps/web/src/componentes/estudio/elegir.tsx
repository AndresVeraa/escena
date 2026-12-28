'use client';

import { useId } from 'react';
import {
  GENEROS,
  NOMBRES_ROL_CREADOR,
  ROLES_CREADOR,
  type RolCreador,
} from '@escena/tipos';
import { CLASE_CHIP, IconoCheck } from '@/componentes/ui';

const alternar = <T,>(lista: T[], valor: T) =>
  lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor];

const QUE_HACE: Record<RolCreador, string> = {
  artista: 'Canto, toco o tengo un proyecto musical',
  productor: 'Dirijo proyectos, arreglos y grabaciones',
  beatmaker: 'Creo bases, instrumentales y ritmos',
  dj: 'Mezclo en vivo y en fiestas',
  compositor: 'Escribo letras, melodías o arreglos',
  ingeniero: 'Ingeniería de sonido y pulido final',
};

/** Tarjetas que son casillas: el visto dice que está marcada, no solo el color. */
export function ElegirRoles({
  roles,
  alCambiar,
  error,
}: {
  roles: RolCreador[];
  alCambiar: (roles: RolCreador[]) => void;
  error?: string;
}) {
  const id = useId();
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 font-semibold">¿Qué haces en la música?</legend>
      <div className="grid gap-3 md:grid-cols-2">
        {ROLES_CREADOR.map((r) => (
          <label
            key={r}
            className="flex min-h-16 cursor-pointer items-center gap-3 rounded-md border border-borde bg-superficie px-4 py-3 transition-colors duration-200 has-checked:border-accion has-checked:bg-accion/10 has-focus-visible:shadow-[var(--anillo-foco)]"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">
                {NOMBRES_ROL_CREADOR[r]}
              </span>
              <span className="block text-texto-secundario">{QUE_HACE[r]}</span>
            </span>
            <input
              type="checkbox"
              checked={roles.includes(r)}
              onChange={() => alCambiar(alternar(roles, r))}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-[6px] border-2 border-texto-secundario text-transparent peer-checked:border-accion peer-checked:bg-accion peer-checked:text-sobre-accion"
            >
              <IconoCheck className="size-4" />
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function ElegirGeneros({
  generos,
  alCambiar,
  error,
}: {
  generos: string[];
  alCambiar: (generos: string[]) => void;
  error?: string;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      aria-describedby={`${id}-ayuda`}
      className="flex flex-col gap-3"
    >
      <p id={id} className="font-semibold">
        Géneros
      </p>
      <p id={`${id}-ayuda`} className="text-texto-secundario">
        Elige de 1 a 3. Van {generos.length}.
      </p>
      <div className="flex flex-wrap gap-2">
        {GENEROS.map((g) => {
          const elegido = generos.includes(g);
          return (
            <button
              key={g}
              type="button"
              aria-pressed={elegido}
              disabled={!elegido && generos.length >= 3}
              onClick={() => alCambiar(alternar(generos, g))}
              className={`${CLASE_CHIP} gap-1.5 disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {elegido && <IconoCheck className="size-4" />}
              {g}
            </button>
          );
        })}
      </div>
      {error && <p className="text-error">{error}</p>}
    </div>
  );
}
