import type { Metadata } from 'next';
import { listaApelacionesSchema } from '@escena/tipos';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { TarjetaApelacion } from '@/componentes/moderacion/Apelaciones';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { pedirPanel } from '@/lib/panel';

export const metadata: Metadata = { title: 'Apelaciones' };

export default async function Apelaciones() {
  const lista = await pedirPanel('/apelaciones', listaApelacionesSchema);
  return (
    <PaginaEstudio
      titulo="Apelaciones"
      detalle="Cada medida se puede apelar una vez. La revisa otra persona del equipo, si la hay."
      ancho="lectura"
    >
      {lista.length === 0 ? (
        <Vacio titulo="Nadie ha apelado" />
      ) : (
        lista.map((a) => <TarjetaApelacion key={a.id} apelacion={a} />)
      )}
    </PaginaEstudio>
  );
}
