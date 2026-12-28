import type { Metadata } from 'next';
import Link from 'next/link';
import { listaCasosSchema } from '@escena/tipos';
import { CLASE_PESTANA, PaginaEstudio } from '@/componentes/estudio/partes';
import { ListaCasos } from '@/componentes/moderacion/ListaCasos';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { pedirPanel } from '@/lib/panel';

export const metadata: Metadata = { title: 'Reportes' };

export default async function Casos({
  searchParams,
}: PageProps<'/moderacion/casos'>) {
  const cerrados = (await searchParams).ver === 'cerrados';
  const casos = await pedirPanel(
    `/casos?estado=${cerrados ? 'cerrado' : 'abierto'}`,
    listaCasosSchema,
  );
  return (
    <PaginaEstudio titulo="Reportes">
      <nav aria-label="Estado" className="flex gap-6 border-b border-borde">
        <Link
          href="/moderacion/casos"
          aria-current={cerrados ? undefined : 'page'}
          className={CLASE_PESTANA}
        >
          Por revisar
        </Link>
        <Link
          href="/moderacion/casos?ver=cerrados"
          aria-current={cerrados ? 'page' : undefined}
          className={CLASE_PESTANA}
        >
          Cerrados
        </Link>
      </nav>
      {casos.length === 0 ? (
        <Vacio
          titulo={
            cerrados
              ? 'Todavía no hay casos cerrados'
              : 'No hay nada por revisar'
          }
        />
      ) : (
        <ListaCasos casos={casos} />
      )}
    </PaginaEstudio>
  );
}
