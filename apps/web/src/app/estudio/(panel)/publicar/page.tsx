import type { Metadata } from 'next';
import { CrearPublicacion } from '@/componentes/estudio/CrearPublicacion';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { buscarArtista, leerSesion } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Crear publicación' };

export default async function PaginaPublicar() {
  const { estudio } = await leerSesion();
  const artista = estudio && (await buscarArtista(estudio.slug));
  return (
    <PaginaEstudio volver="/estudio" titulo="Crear publicación" ancho="lectura">
      <CrearPublicacion
        canciones={(artista?.lanzamientos ?? []).flatMap((l) =>
          l.canciones.map(({ id, titulo }) => ({ id, titulo })),
        )}
      />
    </PaginaEstudio>
  );
}
