import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { MarcoEstudio } from '@/componentes/estudio/MarcoEstudio';
import { SubidasProvider } from '@/componentes/estudio/subidas';
import { leerSesion } from '@/lib/servidor';

export const metadata: Metadata = {
  title: { default: 'Estudio', template: '%s · Escena Estudio' },
  robots: { index: false, follow: false },
};

/**
 * Solo entra quien tiene cuenta de creador. Es comodidad, no seguridad: cada dato del
 * estudio lo protege la API, que comprueba la sesión, el rol y el dueño.
 */
export default async function LayoutEstudio({
  children,
}: {
  children: ReactNode;
}) {
  const { cuenta, estudio } = await leerSesion();
  if (!cuenta) redirect('/entrar?volver=/estudio');
  if (!cuenta.activa) redirect('/cuenta-pendiente');
  if (!estudio) redirect('/estudio/solicitud');
  return (
    <SubidasProvider>
      <MarcoEstudio>{children}</MarcoEstudio>
    </SubidasProvider>
  );
}
