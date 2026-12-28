import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import {
  ActivarDosPasos,
  MisDosPasos,
} from '@/componentes/moderacion/DosPasos';
import { leerSesion } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Verificación en dos pasos' };

export default async function DosPasos() {
  const { cuenta } = await leerSesion();
  if (!cuenta) redirect('/entrar?volver=/moderacion');
  if (!cuenta.equipo) notFound();
  return (
    <MarcoCuenta volver="/">
      {cuenta.equipo.dosPasos ? <MisDosPasos /> : <ActivarDosPasos />}
    </MarcoCuenta>
  );
}
