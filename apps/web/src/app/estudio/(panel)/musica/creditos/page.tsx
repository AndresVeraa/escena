import type { Metadata } from 'next';
import { creditosRecibidosSchema } from '@escena/tipos';
import { CreditosRecibidos } from '@/componentes/estudio/CreditosRecibidos';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { PestanasMusica } from '@/componentes/estudio/PestanasMusica';
import { leerSesion, pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Créditos' };

export default async function PaginaCreditos() {
  const { estudio } = await leerSesion();
  const creditos =
    (await pedirApi('/estudio/creditos', creditosRecibidosSchema)) ?? [];
  return (
    <PaginaEstudio titulo="Mi música">
      <PestanasMusica
        actual="creditos"
        pendientes={creditos.filter((c) => c.estado === 'pendiente').length}
        esDj={estudio?.roles.includes('dj') ?? false}
      />
      <CreditosRecibidos inicial={creditos} />
    </PaginaEstudio>
  );
}
