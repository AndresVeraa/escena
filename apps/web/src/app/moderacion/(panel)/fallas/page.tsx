import type { Metadata } from 'next';
import { listaFallasSchema } from '@escena/tipos';
import { PaginaEstudio, Panel } from '@/componentes/estudio/partes';
import { FilaFalla } from '@/componentes/moderacion/Fallas';
import { pedirPanel } from '@/lib/panel';

export const metadata: Metadata = { title: 'Fallas' };

export default async function Fallas() {
  const lista = await pedirPanel('/fallas', listaFallasSchema);
  return (
    <PaginaEstudio
      titulo="Fallas"
      detalle="Lo que cuentan quienes prueban Escena. Las resueltas se borran a los 6 meses."
      ancho="lectura"
    >
      <Panel>
        {lista.length === 0 ? (
          <p className="text-texto-secundario">
            Nadie ha contado una falla todavía.
          </p>
        ) : (
          <ul className="divide-y divide-borde">
            {lista.map((f) => (
              <FilaFalla key={f.id} falla={f} />
            ))}
          </ul>
        )}
      </Panel>
    </PaginaEstudio>
  );
}
