'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { miCuentaSchema, type Bloqueo } from '@escena/tipos';
import { Boton, CLASE_ENLACE_SUAVE, Dialogo } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';

/**
 * Por qué no se ve algo explícito y cómo verlo. La decisión es de la API: sin cuenta de
 * adulto con el ajuste activado, el contenido no llega al navegador.
 */
export function DialogoExplicito({
  bloqueo,
  alCerrar,
}: {
  bloqueo: Bloqueo | null;
  alCerrar: () => void;
}) {
  const router = useRouter();
  const ruta = usePathname();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!bloqueo) return null;

  async function activar() {
    setEnviando(true);
    const r = await llamarApi('PATCH', '/cuentas/yo', {
      cuerpo: { mostrarExplicito: true },
      esquema: miCuentaSchema,
    });
    setEnviando(false);
    if (!r.ok) return setError(r.mensaje);
    alCerrar();
    router.refresh();
  }

  return (
    <Dialogo titulo="Contenido explícito" alCerrar={alCerrar}>
      <div className="flex flex-col gap-4">
        {bloqueo === 'cuenta' ? (
          <>
            <p>
              El artista marcó esto como explícito. Solo se muestra a personas
              mayores de 18 años con una cuenta.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={`/entrar?volver=${encodeURIComponent(ruta)}`}
                onClick={alCerrar}
                className={CLASE_ENLACE_SUAVE}
              >
                Entrar
              </Link>
              <Link
                href="/registro"
                onClick={alCerrar}
                className={CLASE_ENLACE_SUAVE}
              >
                Crear cuenta
              </Link>
            </div>
          </>
        ) : (
          <>
            <p>
              El artista marcó esto como explícito. Si quieres, puedes mostrar
              este contenido desde ahora. Se cambia cuando quieras en Ajustes.
            </p>
            {error && (
              <p role="alert" className="text-error">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Boton onClick={activar} aria-disabled={enviando}>
                Mostrar contenido explícito
              </Boton>
              <Boton variante="suave" onClick={alCerrar}>
                Ahora no
              </Boton>
            </div>
          </>
        )}
      </div>
    </Dialogo>
  );
}
