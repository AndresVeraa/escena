import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { VolverAEntrar } from '@/componentes/moderacion/DosPasos';
import { leerSesion } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Vuelve a entrar' };

export default async function Pagina() {
  if (!(await leerSesion()).cuenta?.equipo) notFound();
  return (
    <MarcoCuenta volver="/">
      <VolverAEntrar />
    </MarcoCuenta>
  );
}
