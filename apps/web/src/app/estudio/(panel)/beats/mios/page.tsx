import type { Metadata } from 'next';
import { beatsPropiosSchema, perfilEstudioSchema } from '@escena/tipos';
import { MisBeats } from '@/componentes/estudio/MisBeats';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { PestanasBeats } from '@/componentes/estudio/PestanasBeats';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Mis beats' };

export default async function PaginaMisBeats() {
  const [beats, perfil] = await Promise.all([
    pedirApi('/estudio/beats/mios', beatsPropiosSchema),
    pedirApi('/estudio/perfil', perfilEstudioSchema),
  ]);
  return (
    <PaginaEstudio titulo="Beats">
      <PestanasBeats actual="mios" />
      <MisBeats
        inicial={beats ?? []}
        conMarcaVoz={perfil?.conMarcaVoz ?? false}
      />
    </PaginaEstudio>
  );
}
