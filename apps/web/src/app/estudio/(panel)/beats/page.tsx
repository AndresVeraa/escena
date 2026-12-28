import type { Metadata } from 'next';
import Link from 'next/link';
import { filtrosBeatsSchema, paginaBeatsSchema } from '@escena/tipos';
import { FiltrosBeats } from '@/componentes/estudio/FiltrosBeats';
import { PaginaEstudio } from '@/componentes/estudio/partes';
import { PestanasBeats } from '@/componentes/estudio/PestanasBeats';
import { TarjetaBeat } from '@/componentes/estudio/TarjetaBeat';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { CLASE_ENLACE_SUAVE } from '@/componentes/ui';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Beats' };

export default async function PaginaBeats({
  searchParams,
}: PageProps<'/estudio/beats'>) {
  const leidos = filtrosBeatsSchema.safeParse(await searchParams);
  const f = leidos.success ? leidos.data : { pagina: 1 };
  const direccion = (base: string, pagina: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, pagina }))
      if (v !== undefined && !(k === 'pagina' && v === 1)) p.set(k, String(v));
    return p.size ? `${base}?${p}` : base;
  };
  const datos = await pedirApi(
    direccion('/estudio/beats', f.pagina),
    paginaBeatsSchema,
  );
  const texto = (v?: string | number) => (v === undefined ? '' : String(v));
  const filtros = {
    q: texto('q' in f ? f.q : undefined),
    genero: texto('genero' in f ? f.genero : undefined),
    ambiente: texto('ambiente' in f ? f.ambiente : undefined),
    tonalidad: texto('tonalidad' in f ? f.tonalidad : undefined),
    bpmMinimo: texto('bpmMinimo' in f ? f.bpmMinimo : undefined),
    bpmMaximo: texto('bpmMaximo' in f ? f.bpmMaximo : undefined),
  };
  const beats = datos?.elementos ?? [];
  return (
    <PaginaEstudio
      titulo="Beats"
      detalle="De productores y beatmakers de aquí. El trato lo cierran ustedes: Escena no cobra nada."
    >
      <PestanasBeats actual="catalogo" />
      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        <FiltrosBeats key={JSON.stringify(filtros)} inicial={filtros} />
        <section
          aria-label="Resultados"
          className="flex min-w-0 flex-1 flex-col gap-4"
        >
          <p role="status" className="text-texto-secundario">
            {datos?.total === 1 ? '1 beat' : `${datos?.total ?? 0} beats`}
          </p>
          {beats.length === 0 ? (
            <Vacio titulo="No hay beats con esos filtros.">
              <Link href="/estudio/beats" className={CLASE_ENLACE_SUAVE}>
                Ver todos
              </Link>
            </Vacio>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {beats.map((b) => (
                <li key={b.id}>
                  <TarjetaBeat beat={b} />
                </li>
              ))}
            </ul>
          )}
          <nav aria-label="Páginas" className="flex gap-3 empty:hidden">
            {f.pagina > 1 && (
              <Link
                href={direccion('/estudio/beats', f.pagina - 1)}
                className={CLASE_ENLACE_SUAVE}
              >
                Anteriores
              </Link>
            )}
            {datos?.siguiente && (
              <Link
                href={direccion('/estudio/beats', datos.siguiente)}
                className={CLASE_ENLACE_SUAVE}
              >
                Más beats
              </Link>
            )}
          </nav>
        </section>
      </div>
    </PaginaEstudio>
  );
}
