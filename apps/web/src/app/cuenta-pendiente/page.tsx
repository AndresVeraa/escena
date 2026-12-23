import type { Metadata } from 'next';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { CuentaPendiente } from '@/componentes/cuentas/CuentaPendiente';

export const metadata: Metadata = {
  title: 'Tu cuenta',
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <MarcoCuenta volver="/">
      <CuentaPendiente />
    </MarcoCuenta>
  );
}
