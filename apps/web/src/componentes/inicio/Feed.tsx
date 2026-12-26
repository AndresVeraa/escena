import Link from 'next/link';
import {
  explorarSchema,
  fechasSeguidosSchema,
  paginaPublicacionesSchema,
} from '@escena/tipos';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina, TituloPagina, Vacio } from '@/componentes/navegacion/Pagina';
import { Seccion } from '@/componentes/navegacion/Seccion';
import { ListaFechas } from '@/componentes/perfil/ListaFechas';
import { ListaArtistas } from '@/componentes/social/ListaArtistas';
import { ListaPublicaciones } from '@/componentes/social/ListaPublicaciones';
import { CLASE_ENLACE_SUAVE } from '@/componentes/ui';
import { leerSesion, pedirApi } from '@/lib/servidor';

/** Inicio con cuenta: lo que publican los artistas que sigue, de lo más nuevo a lo más viejo. */
export async function Feed() {
  const [{ marcas }, publicaciones, fechas, explorar] = await Promise.all([
    leerSesion(),
    pedirApi('/inicio', paginaPublicacionesSchema),
    pedirApi('/inicio/fechas', fechasSeguidosSchema),
    pedirApi('/explorar', explorarSchema),
  ]);
  const sugeridos = (explorar?.artistas ?? [])
    .filter((a) => !marcas.artistas.includes(a.id))
    .slice(0, 6);
  const hay = publicaciones && publicaciones.elementos.length > 0;

  return (
    <>
      <BarraSuperior />
      <Pagina>
        <TituloPagina detalle="Sin anuncios, y tu feed sin algoritmos.">
          Tu inicio
        </TituloPagina>
        <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-10">
            {hay ? (
              <ListaPublicaciones inicial={publicaciones} />
            ) : (
              <Vacio
                titulo={
                  marcas.artistas.length > 0
                    ? 'Los artistas que sigues todavía no han publicado.'
                    : 'Aquí verás lo que publiquen los artistas que sigas.'
                }
              >
                <Link href="/explorar" className={CLASE_ENLACE_SUAVE}>
                  Explorar artistas
                </Link>
              </Vacio>
            )}
            {!hay && sugeridos.length > 0 && (
              <Seccion titulo="Para empezar" verTodo="/explorar">
                <ListaArtistas artistas={sugeridos} />
              </Seccion>
            )}
          </div>
          {fechas && fechas.length > 0 && (
            <aside
              aria-label="Próximas fechas"
              className="max-xl:order-first max-xl:[&_li:nth-child(n+2)]:hidden xl:sticky xl:top-10 xl:self-start"
            >
              <Seccion titulo="Próximas fechas">
                <ListaFechas fechas={fechas.slice(0, 3)} />
              </Seccion>
            </aside>
          )}
        </div>
      </Pagina>
    </>
  );
}
