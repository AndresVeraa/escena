import type { Metadata } from 'next';
import { Ajustes } from '@/componentes/cuentas/Ajustes';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina } from '@/componentes/navegacion/Pagina';
import paquete from '../../../../package.json';

export const metadata: Metadata = {
  title: 'Ajustes',
  robots: { index: false, follow: false },
};

export default function PaginaAjustes() {
  return (
    <>
      <BarraSuperior volver="/" titulo="Ajustes" />
      <Pagina ancho="lectura">
        <Ajustes version={paquete.version} />
      </Pagina>
    </>
  );
}
