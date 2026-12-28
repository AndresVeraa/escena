import type { Metadata } from 'next';
import { paginaRegistroSchema } from '@escena/tipos';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { Registro } from '@/componentes/moderacion/Registro';
import { exigirEquipo, pedirPanel } from '@/lib/panel';

export const metadata: Metadata = { title: 'Registro de acciones' };

export default async function PaginaRegistro() {
  const { rol } = await exigirEquipo();
  const inicial = await pedirPanel('/registro', paginaRegistroSchema);
  return (
    <PaginaEstudio
      titulo="Registro de acciones"
      detalle={`${rol === 'administrador' ? 'Lo que ha hecho todo el equipo.' : 'Lo que has hecho tú.'} Nadie puede cambiarlo ni borrarlo.`}
      ancho="lectura"
    >
      <Registro inicial={inicial} />
    </PaginaEstudio>
  );
}
