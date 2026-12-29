import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TERMINOS } from '@escena/tipos';
import { PaginaLegal } from '@/componentes/legal/PaginaLegal';
import { fechaLarga } from '@/lib/fechas';

export const metadata: Metadata = { title: 'Términos de uso' };

/** No existe hasta que el abogado entregue el texto (packages/tipos/src/terminos.ts). */
export default function Terminos() {
  if (!TERMINOS) notFound();
  return (
    <PaginaLegal corto="Términos">
      <div className="flex flex-col gap-3">
        <h1 className="text-h1">Términos de uso</h1>
        <p className="text-texto-secundario">
          Versión del {fechaLarga(`${TERMINOS.version}T12:00:00Z`)}
        </p>
      </div>
      {TERMINOS.apartados.map((a) => (
        <section key={a.titulo} className="flex flex-col gap-3">
          <h2 className="text-h3">{a.titulo}</h2>
          {a.parrafos.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
      ))}
    </PaginaLegal>
  );
}
