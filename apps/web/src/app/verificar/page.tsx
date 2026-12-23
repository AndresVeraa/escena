import type { Metadata } from 'next';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { VerificarCorreo } from '@/componentes/cuentas/EnlacesDeCorreo';

export const metadata: Metadata = {
  title: 'Confirmar correo',
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <MarcoCuenta>
      <VerificarCorreo />
    </MarcoCuenta>
  );
}
