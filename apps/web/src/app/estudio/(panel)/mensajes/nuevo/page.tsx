import type { Metadata } from 'next';
import { ElegirDestinatario } from '@/componentes/estudio/ElegirDestinatario';
import { PaginaEstudio } from '@/componentes/estudio/partes';

export const metadata: Metadata = { title: 'Mensaje nuevo' };

export default function PaginaMensajeNuevo() {
  return (
    <PaginaEstudio
      volver="/estudio/mensajes"
      titulo="Mensaje nuevo"
      ancho="lectura"
    >
      <ElegirDestinatario />
    </PaginaEstudio>
  );
}
