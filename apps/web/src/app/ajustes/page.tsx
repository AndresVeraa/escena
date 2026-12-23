import type { Metadata } from 'next';
import { Ajustes } from '@/componentes/cuentas/Ajustes';
import { MarcoCuenta } from '@/componentes/cuentas/MarcoCuenta';
import paquete from '../../../package.json';

export const metadata: Metadata = {
  title: 'Ajustes',
  robots: { index: false, follow: false },
};

export default function PaginaAjustes() {
  return (
    <MarcoCuenta volver="/" ancho="amplio">
      <Ajustes version={paquete.version} />
    </MarcoCuenta>
  );
}
