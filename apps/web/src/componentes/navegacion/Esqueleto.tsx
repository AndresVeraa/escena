import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina } from '@/componentes/navegacion/Pagina';

/** Esqueleto mientras llega la página. */
export function Esqueleto() {
  return (
    <>
      <BarraSuperior />
      <Pagina>
        <p role="status" className="sr-only">
          Cargando…
        </p>
        <div aria-hidden="true" className="flex animate-pulse flex-col gap-6">
          <div className="h-10 w-2/3 max-w-sm rounded-md bg-superficie" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="size-12 rounded-sm bg-superficie" />
              <div className="h-5 flex-1 rounded-sm bg-superficie" />
            </div>
          ))}
        </div>
      </Pagina>
    </>
  );
}
