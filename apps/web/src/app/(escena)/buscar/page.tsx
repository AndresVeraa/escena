import type { Metadata } from 'next';
import { Buscador } from '@/componentes/buscar/Buscador';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina, TituloPagina } from '@/componentes/navegacion/Pagina';

export const metadata: Metadata = {
  title: 'Buscar',
  robots: { index: false, follow: true },
};

export default async function Buscar({ searchParams }: PageProps<'/buscar'>) {
  const { q } = await searchParams;
  return (
    <>
      <BarraSuperior volver="/explorar" titulo="Buscar" />
      <Pagina>
        <div className="sr-only">
          <TituloPagina>Buscar</TituloPagina>
        </div>
        <Buscador inicial={typeof q === 'string' ? q.slice(0, 80) : ''} />
      </Pagina>
    </>
  );
}
