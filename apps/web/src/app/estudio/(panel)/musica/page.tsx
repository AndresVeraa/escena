import type { Metadata } from 'next';
import Link from 'next/link';
import {
  beatsPropiosSchema,
  creditosRecibidosSchema,
  listaLanzamientosSchema,
  setsSchema,
} from '@escena/tipos';
import { MiMusica } from '@/componentes/estudio/MiMusica';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { PestanasMusica } from '@/componentes/estudio/PestanasMusica';
import { CLASE_ENLACE_PRINCIPAL } from '@/componentes/ui';
import { leerSesion, pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Mi música' };

export default async function PaginaMusica() {
  const { estudio } = await leerSesion();
  const esDj = estudio?.roles.includes('dj') ?? false;
  const [lanzamientos, creditos, beats, sets] = await Promise.all([
    pedirApi('/estudio/lanzamientos', listaLanzamientosSchema),
    pedirApi('/estudio/creditos', creditosRecibidosSchema),
    pedirApi('/estudio/beats/mios', beatsPropiosSchema),
    esDj ? pedirApi('/estudio/sets', setsSchema) : null,
  ]);
  return (
    <PaginaEstudio
      titulo="Mi música"
      acciones={
        <Link href="/estudio/subir" className={CLASE_ENLACE_PRINCIPAL}>
          Subir música
        </Link>
      }
    >
      <PestanasMusica
        actual="lanzamientos"
        pendientes={
          (creditos ?? []).filter((c) => c.estado === 'pendiente').length
        }
        esDj={esDj}
      />
      <MiMusica
        lanzamientos={lanzamientos ?? []}
        beats={beats ?? []}
        sets={sets?.length ?? 0}
      />
    </PaginaEstudio>
  );
}
