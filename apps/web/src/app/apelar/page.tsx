import type { Metadata } from 'next';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { Apelar } from '@/componentes/moderacion/Apelar';

export const metadata: Metadata = {
  title: 'Responder a una decisión',
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <MarcoCuenta>
      <Apelar />
    </MarcoCuenta>
  );
}
