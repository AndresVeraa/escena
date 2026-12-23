'use client';

import { useId, useState, type ReactNode } from 'react';
import { IconoBajar, unirClases } from '@/componentes/ui';

/** Grupo de filas de Ajustes, con su título. */
export function Grupo({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-h3">
        {titulo}
      </h2>
      <div className="divide-y divide-borde rounded-lg bg-superficie">
        {children}
      </div>
    </section>
  );
}

/** Fila que se abre para mostrar su formulario ahí mismo. */
export function Fila({
  icono,
  titulo,
  valor,
  children,
}: {
  icono: ReactNode;
  titulo: string;
  valor?: string;
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const id = useId();
  return (
    <div>
      <h3 className="font-sans text-cuerpo font-normal tracking-normal">
        <button
          type="button"
          aria-expanded={abierta}
          aria-controls={id}
          onClick={() => setAbierta((a) => !a)}
          className="flex min-h-16 w-full items-center gap-3 rounded-lg px-4 py-3 text-left transition-colors duration-200 hover:bg-texto/6"
        >
          {icono}
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{titulo}</span>
            {valor && (
              <span className="block truncate text-texto-secundario">
                {valor}
              </span>
            )}
          </span>
          <IconoBajar
            className={unirClases(
              'size-5 shrink-0 transition-transform duration-200',
              abierta && 'rotate-180',
            )}
          />
        </button>
      </h3>
      <div id={id} hidden={!abierta} className="px-4 pt-2 pb-5">
        {/* Se desmonta al cerrar: no queda una contraseña escrita por ahí. */}
        {abierta && children}
      </div>
    </div>
  );
}
