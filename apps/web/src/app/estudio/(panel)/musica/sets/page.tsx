import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { creditosRecibidosSchema, setsSchema } from '@escena/tipos';
import { MisSets } from '@/componentes/estudio/MisSets';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { PestanasMusica } from '@/componentes/estudio/PestanasMusica';
import { leerSesion, pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Sets' };

export default async function PaginaSets() {
  const { estudio } = await leerSesion();
  if (!estudio?.roles.includes('dj')) redirect('/estudio/musica');
  const [sets, creditos] = await Promise.all([
    pedirApi('/estudio/sets', setsSchema),
    pedirApi('/estudio/creditos', creditosRecibidosSchema),
  ]);
  return (
    <PaginaEstudio titulo="Mi música">
      <PestanasMusica
        actual="sets"
        esDj
        pendientes={
          (creditos ?? []).filter((c) => c.estado === 'pendiente').length
        }
      />
      <MisSets inicial={sets ?? []} />
    </PaginaEstudio>
  );
}
