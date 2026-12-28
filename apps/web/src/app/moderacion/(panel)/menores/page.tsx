import type { Metadata } from 'next';
import { listaMenoresSchema } from '@escena/tipos';
import { PaginaEstudio, Panel } from '@/componentes/estudio/partes';
import { FilaMenor } from '@/componentes/moderacion/Menores';
import { pedirPanel } from '@/lib/panel';

export const metadata: Metadata = { title: 'Solicitudes de menores' };

export default async function Menores() {
  const lista = await pedirPanel('/menores', listaMenoresSchema, {
    soloAdministracion: true,
  });
  return (
    <PaginaEstudio
      titulo="Solicitudes de menores"
      detalle="Solo para consultar. Autorizar una cuenta le corresponde al acudiente, nunca a Escena. Cada vez que abres esta lista queda anotado."
      ancho="lectura"
    >
      <Panel>
        {lista.length === 0 ? (
          <p className="text-texto-secundario">
            No hay solicitudes pendientes.
          </p>
        ) : (
          <ul className="divide-y divide-borde">
            {lista.map((s) => (
              <FilaMenor key={s.id} solicitud={s} />
            ))}
          </ul>
        )}
      </Panel>
    </PaginaEstudio>
  );
}
