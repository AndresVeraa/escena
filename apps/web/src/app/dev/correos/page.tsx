import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { correoDesarrolloSchema } from '@escena/tipos';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { Titulo } from '@/componentes/cuentas/partes';
import { Tarjeta } from '@/componentes/ui';
import { API_URL } from '@/config/servidor';

const esProduccion = process.env.NODE_ENV === 'production';

export const metadata: Metadata = esProduccion
  ? {}
  : {
      title: 'Bandeja de correos',
      robots: { index: false, follow: false },
    };

// Página interna: los correos que Escena enviaría. Solo existe en desarrollo.
export default async function Bandeja() {
  if (esProduccion) notFound();
  const respuesta = await fetch(`${API_URL}/dev/correos`, {
    cache: 'no-store',
  });
  const correos = z.array(correoDesarrolloSchema).parse(await respuesta.json());

  return (
    <MarcoCuenta volver="/" ancho="amplio">
      <Titulo
        detalle={
          <p>
            Solo en desarrollo: aquí llegan los correos en lugar de enviarse.
            Del más reciente al más antiguo; recarga para ver los nuevos.
          </p>
        }
      >
        Bandeja de correos
      </Titulo>
      {correos.length === 0 && (
        <p className="text-center">Todavía no hay correos.</p>
      )}
      <ul className="flex flex-col gap-4">
        {correos.map((c) => (
          <li key={c.id}>
            <Tarjeta className="flex flex-col gap-3">
              <p className="break-words text-texto-secundario">
                Para {c.para} ·{' '}
                {new Intl.DateTimeFormat('es-CO', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'America/Bogota',
                }).format(new Date(c.fecha))}
              </p>
              <h2 className="text-h3">{c.asunto}</h2>
              {c.parrafos.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {c.boton && (
                <a
                  href={c.boton.url}
                  className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4"
                >
                  {c.boton.texto}
                </a>
              )}
            </Tarjeta>
          </li>
        ))}
      </ul>
    </MarcoCuenta>
  );
}
