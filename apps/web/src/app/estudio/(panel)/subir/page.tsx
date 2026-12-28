import type { Metadata } from 'next';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { SubirMusica } from '@/componentes/estudio/SubirMusica';

export const metadata: Metadata = { title: 'Subir música' };

export default function PaginaSubir() {
  return (
    <PaginaEstudio
      volver="/estudio"
      titulo="Sube tu música"
      ancho="lectura"
      detalle="Paso 1 de 2. Una canción, o todas las de un EP o álbum a la vez."
    >
      <SubirMusica />
    </PaginaEstudio>
  );
}
