import type { Metadata } from 'next';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { AutorizacionAcudiente } from '@/componentes/cuentas/AutorizacionAcudiente';

export const metadata: Metadata = {
  title: 'Autorizar una cuenta',
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <MarcoCuenta>
      <AutorizacionAcudiente />
    </MarcoCuenta>
  );
}
