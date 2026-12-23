import type { Metadata } from 'next';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { RestablecerContrasena } from '@/componentes/cuentas/EnlacesDeCorreo';

export const metadata: Metadata = {
  title: 'Contraseña nueva',
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <MarcoCuenta>
      <RestablecerContrasena />
    </MarcoCuenta>
  );
}
