'use client';

import Link from 'next/link';
import { useState } from 'react';
import { NOMBRES_CREDITO, type CreditoRecibido } from '@escena/tipos';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { Boton, IconoCerrar, IconoCheck } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

/** Créditos que otros le dieron: solo aparecen en su perfil si los confirma. */
export function CreditosRecibidos({ inicial }: { inicial: CreditoRecibido[] }) {
  const { avisar } = useSesion();
  const [creditos, setCreditos] = useState(inicial);
  const [ocupado, setOcupado] = useState<string | null>(null);

  async function responder(c: CreditoRecibido, confirma: boolean) {
    if (ocupado) return;
    setOcupado(c.id);
    const r = await llamarApi('POST', `/estudio/creditos/${c.id}/respuesta`, {
      cuerpo: { confirma },
    });
    setOcupado(null);
    if (!r.ok) return avisar(r.mensaje);
    setCreditos((todos) =>
      todos.map((x) =>
        x.id === c.id
          ? { ...x, estado: confirma ? 'confirmado' : 'rechazado' }
          : x,
      ),
    );
    avisar(confirma ? 'Crédito confirmado' : 'Listo, no aparecerás en ella');
  }

  if (creditos.length === 0)
    return (
      <Vacio titulo="Nadie te ha dado crédito todavía.">
        <p className="text-texto-secundario">
          Cuando un artista te agregue a una canción, la verás aquí para
          confirmarla. Las confirmadas aparecen en tu perfil.
        </p>
      </Vacio>
    );
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {creditos.map((c) => (
        <li
          key={c.id}
          className="flex flex-col gap-4 rounded-lg border border-borde bg-superficie p-4"
        >
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={c.portadaUrl}
              alt=""
              width={64}
              height={64}
              className="size-16 shrink-0 rounded-sm object-cover"
            />
            <div className="min-w-0">
              <p>
                <Link
                  href={`/${c.de.slug}`}
                  className="-my-2.5 inline-block py-2.5 font-semibold underline-offset-4 hover:underline"
                >
                  {c.de.nombre}
                </Link>{' '}
                te dio crédito de <strong>{NOMBRES_CREDITO[c.tipo]}</strong>
              </p>
              <p className="text-texto-secundario">
                En{' '}
                {c.ruta ? (
                  <Link
                    href={c.ruta}
                    className="-my-2.5 inline-block py-2.5 underline underline-offset-4"
                  >
                    «{c.cancion}»
                  </Link>
                ) : (
                  `«${c.cancion}»`
                )}
              </p>
            </div>
          </div>
          {c.estado === 'pendiente' ? (
            <>
              <p className="text-texto-secundario">
                Si confirmas, la canción aparecerá en tu perfil, en
                Producciones.
              </p>
              <div className="flex flex-wrap gap-3">
                <Boton
                  icono={<IconoCheck />}
                  className="h-12"
                  aria-disabled={ocupado === c.id}
                  aria-label={`Confirmar crédito en ${c.cancion}`}
                  onClick={() => void responder(c, true)}
                >
                  Confirmar
                </Boton>
                <Boton
                  variante="suave"
                  aria-disabled={ocupado === c.id}
                  aria-label={`No soy yo en ${c.cancion}`}
                  onClick={() => void responder(c, false)}
                >
                  No soy yo
                </Boton>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="inline-flex items-center gap-2 font-semibold">
                {c.estado === 'confirmado' ? (
                  <>
                    <IconoCheck className="size-5 text-exito" /> Confirmado
                  </>
                ) : (
                  <>
                    <IconoCerrar /> Dijiste que no eres tú
                  </>
                )}
              </p>
              <Boton
                variante="suave"
                aria-disabled={ocupado === c.id}
                onClick={() => void responder(c, c.estado !== 'confirmado')}
              >
                {c.estado === 'confirmado' ? 'Quitarme' : 'Sí soy yo'}
              </Boton>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
