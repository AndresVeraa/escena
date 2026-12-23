import type { Metadata } from 'next';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import { FormularioRecuperar } from '@/componentes/cuentas/FormularioRecuperar';

export const metadata: Metadata = {
  title: 'Recuperar contraseña',
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <MarcoCuenta volver="/entrar">
      <FormularioRecuperar />
    </MarcoCuenta>
  );
}
