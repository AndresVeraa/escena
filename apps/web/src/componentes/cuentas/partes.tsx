'use client';

import Link from 'next/link';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import type { Resultado } from '@/lib/api';
import type { Errores } from '@/lib/formularios';

/** Título de una pantalla o de un paso. Con `enfocar`, el lector de pantalla lo lee al llegar. */
export function Titulo({
  children,
  detalle,
  enfocar,
}: {
  children: ReactNode;
  detalle?: ReactNode;
  enfocar?: boolean;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (enfocar) ref.current?.focus();
  }, [enfocar]);
  return (
    <div className="flex flex-col gap-3 text-center">
      <h1
        ref={ref}
        tabIndex={-1}
        className="text-h2 break-words outline-none focus-visible:shadow-none md:text-h1"
      >
        {children}
      </h1>
      {detalle && <div className="text-texto-secundario">{detalle}</div>}
    </div>
  );
}

export const CLASE_ENLACE =
  'inline-flex min-h-11 items-center font-semibold underline underline-offset-4';

/** Un enlace con la forma del botón principal. */
export function EnlaceBoton({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex h-[52px] w-full items-center justify-center rounded-full bg-accion px-6 text-boton text-sobre-accion hover:brightness-110"
    >
      {children}
    </Link>
  );
}

/** Mensaje que aparece después de una acción; el lector de pantalla lo anuncia. */
export function Aviso({
  tipo,
  children,
}: {
  tipo: 'error' | 'listo';
  children: ReactNode;
}) {
  return (
    <p
      role={tipo === 'error' ? 'alert' : 'status'}
      className={tipo === 'error' ? 'text-error' : 'text-exito'}
    >
      {children}
    </p>
  );
}

/**
 * Lo común de los formularios: estado de envío, errores por campo y el foco en el
 * primer campo con problema.
 */
export function useFormulario() {
  /** Va en el <form> como data-formulario: así se encuentra su primer campo con error. */
  const id = useId();
  const [errores, setErrores] = useState<Errores>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (Object.keys(errores).length > 0)
      document
        .querySelector<HTMLElement>(
          `[data-formulario="${id}"] [aria-invalid="true"]`,
        )
        ?.focus();
  }, [errores, id]);

  async function enviar<T>(
    accion: () => Promise<Resultado<T>>,
  ): Promise<Resultado<T> | null> {
    if (enviando) return null; // Un doble toque no envía dos veces.
    setErrores({});
    setErrorGeneral(null);
    setEnviando(true);
    const resultado = await accion();
    setEnviando(false);
    if (!resultado.ok) setErrorGeneral(resultado.mensaje);
    return resultado;
  }

  return {
    id,
    errores,
    setErrores,
    errorGeneral,
    setErrorGeneral,
    enviando,
    enviar,
  };
}

export const alEnviar =
  (accion: () => unknown) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void accion();
  };

/** Solo en desarrollo: los correos no se envían, se ven en la bandeja. */
export function AvisoBandeja() {
  if (process.env.NODE_ENV !== 'development') return null;
  return (
    <p className="rounded-md bg-marca-celeste p-4 text-center text-sobre-accion">
      Desarrollo: los correos no se envían.{' '}
      <Link
        href="/dev/correos"
        className="font-semibold underline underline-offset-4"
      >
        Abrir la bandeja
      </Link>
    </p>
  );
}
