import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';
import {
  cancionConContextoSchema,
  explorarSchema,
  filtrosExplorarSchema,
} from '@escena/tipos';
import { ListaCanciones } from '@/componentes/canciones/FilaCancion';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina, TituloPagina, Vacio } from '@/componentes/navegacion/Pagina';
import { Seccion } from '@/componentes/navegacion/Seccion';
import { ListaArtistas } from '@/componentes/social/ListaArtistas';
import { CLASE_CHIP, CLASE_ENLACE_SUAVE, IconoBuscar } from '@/componentes/ui';
import { pedirApi } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Explorar' };

const cancionesSchema = z.array(cancionConContextoSchema);

type Filtros = { ciudad?: string; genero?: string };

function direccion(filtros: Filtros): string {
  const q = new URLSearchParams();
  if (filtros.ciudad) q.set('ciudad', filtros.ciudad);
  if (filtros.genero) q.set('genero', filtros.genero);
  const texto = q.toString();
  return texto ? `/explorar?${texto}` : '/explorar';
}

export default async function Explorar({
  searchParams,
}: PageProps<'/explorar'>) {
  const leidos = filtrosExplorarSchema.safeParse(await searchParams);
  const filtros: Filtros = leidos.success ? leidos.data : {};
  const consulta = direccion(filtros);
  const filtrado = Boolean(filtros.ciudad ?? filtros.genero);
  const [datos, escuchadas] = await Promise.all([
    pedirApi(consulta, explorarSchema),
    // Con filtros se busca algo concreto: la lista general sobra.
    filtrado ? null : pedirApi('/mas-escuchadas', cancionesSchema),
  ]);
  if (!datos) throw new Error('Explorar no respondió');

  return (
    <>
      <BarraSuperior />
      <Pagina>
        <TituloPagina>Explorar</TituloPagina>
        <div className="flex flex-col gap-5">
          <Link
            href="/buscar"
            className="flex h-14 max-w-xl items-center gap-3 rounded-full bg-campo px-5 text-texto-secundario transition-colors duration-200 hover:text-texto"
          >
            <IconoBuscar className="size-6 shrink-0" />
            Artistas, canciones o playlists
          </Link>
          <Filtro
            titulo="Ciudad"
            todos="Todas"
            opciones={datos.ciudades}
            elegida={filtros.ciudad}
            ir={(ciudad) => direccion({ ...filtros, ciudad })}
          />
          <Filtro
            titulo="Género"
            todos="Todos"
            opciones={datos.generos}
            elegida={filtros.genero}
            ir={(genero) => direccion({ ...filtros, genero })}
          />
        </div>

        {datos.nuevos.length > 0 && (
          <Seccion titulo="Música nueva">
            <ListaCanciones canciones={datos.nuevos.slice(0, 6)} />
          </Seccion>
        )}

        {escuchadas && escuchadas.length > 0 && (
          <Seccion titulo="Lo más escuchado">
            <ListaCanciones canciones={escuchadas.slice(0, 6)} />
          </Seccion>
        )}

        <Seccion
          titulo={
            filtros.ciudad ? `La escena de ${filtros.ciudad}` : 'Artistas'
          }
        >
          {datos.artistas.length > 0 ? (
            <>
              <p className="-mt-3 text-texto-secundario">
                {datos.total} {datos.total === 1 ? 'artista' : 'artistas'}
                {filtros.genero && ` de ${filtros.genero}`}
              </p>
              <ListaArtistas artistas={datos.artistas} />
            </>
          ) : (
            <Vacio
              titulo={
                filtrado
                  ? 'Todavía no hay artistas con estos filtros.'
                  : 'Todavía no hay artistas.'
              }
            >
              {filtrado && (
                <Link href="/explorar" className={CLASE_ENLACE_SUAVE}>
                  Quitar filtros
                </Link>
              )}
            </Vacio>
          )}
        </Seccion>
      </Pagina>
    </>
  );
}

function Filtro({
  titulo,
  todos,
  opciones,
  elegida,
  ir,
}: {
  titulo: string;
  todos: string;
  opciones: string[];
  elegida?: string;
  ir: (opcion?: string) => string;
}) {
  return (
    <nav aria-label={titulo} className="flex min-w-0 flex-col gap-2">
      <p aria-hidden="true" className="text-texto-secundario">
        {titulo}
      </p>
      <ul className="carrusel -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:-mx-6 md:px-6">
        {[undefined, ...opciones].map((o) => (
          <li key={o ?? ''} className="shrink-0">
            <Link
              href={ir(o)}
              scroll={false}
              aria-current={o === elegida ? 'page' : undefined}
              className={CLASE_CHIP}
            >
              {o ?? todos}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
