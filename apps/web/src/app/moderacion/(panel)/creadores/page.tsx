import type { Metadata } from 'next';
import { listaCodigosSchema, listaPorVerificarSchema } from '@escena/tipos';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import {
  Codigos,
  SolicitudDeCreador,
} from '@/componentes/moderacion/Creadores';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { pedirPanel } from '@/lib/panel';

export const metadata: Metadata = { title: 'Verificar creadores' };

const ahora = () => Date.now();

export default async function Creadores() {
  const [lista, codigos] = await Promise.all([
    pedirPanel('/creadores', listaPorVerificarSchema),
    pedirPanel('/codigos', listaCodigosSchema),
  ]);
  return (
    <PaginaEstudio
      titulo="Verificar creadores"
      detalle="Abre sus enlaces y escucha su música: ¿es quien dice ser, y es independiente?"
      ancho="lectura"
    >
      {lista.length === 0 ? (
        <Vacio titulo="Nadie espera verificación" />
      ) : (
        lista.map((c) => <SolicitudDeCreador key={c.id} creador={c} />)
      )}
      <Codigos codigos={codigos} ahora={ahora()} />
    </PaginaEstudio>
  );
}
