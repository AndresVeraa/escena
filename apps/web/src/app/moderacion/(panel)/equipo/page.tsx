import type { Metadata } from 'next';
import { equipoSchema } from '@escena/tipos';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { Equipo } from '@/componentes/moderacion/Equipo';
import { pedirPanel } from '@/lib/panel';

export const metadata: Metadata = { title: 'Equipo' };

export default async function PaginaEquipo() {
  const miembros = await pedirPanel('/equipo', equipoSchema, {
    soloAdministracion: true,
  });
  return (
    <PaginaEstudio
      titulo="Equipo"
      detalle="Las cuentas de administración solo se crean con un comando en el servidor."
      ancho="lectura"
    >
      <Equipo miembros={miembros} />
    </PaginaEstudio>
  );
}
