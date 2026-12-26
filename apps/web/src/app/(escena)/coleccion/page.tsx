import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  listaArtistasSchema,
  listaCancionesSchema,
  listaPlaylistsSchema,
} from '@escena/tipos';
import { ListaCanciones } from '@/componentes/canciones/FilaCancion';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina, TituloPagina, Vacio } from '@/componentes/navegacion/Pagina';
import { CrearPlaylist } from '@/componentes/playlists/CrearPlaylist';
import { ListaPlaylists } from '@/componentes/playlists/ListaPlaylists';
import { ListaArtistas } from '@/componentes/social/ListaArtistas';
import { CLASE_CHIP, CLASE_ENLACE_SUAVE } from '@/componentes/ui';
import { leerSesion, pedirApi } from '@/lib/servidor';

export const metadata: Metadata = {
  title: 'Mi colección',
  robots: { index: false, follow: false },
};

const PESTANAS = [
  { id: 'canciones', texto: 'Canciones' },
  { id: 'artistas', texto: 'Artistas' },
  { id: 'playlists', texto: 'Playlists' },
] as const;

export default async function Coleccion({
  searchParams,
}: PageProps<'/coleccion'>) {
  const { cuenta } = await leerSesion();
  if (!cuenta) redirect('/entrar?volver=/coleccion');
  if (!cuenta.activa) redirect('/cuenta-pendiente');
  const pedida = (await searchParams).ver;
  const ver = PESTANAS.find((p) => p.id === pedida)?.id ?? 'canciones';

  return (
    <>
      <BarraSuperior />
      <Pagina>
        <TituloPagina detalle={cuenta.nombreUsuario}>Mi colección</TituloPagina>
        <nav aria-label="Mi colección" className="-mt-4 flex gap-2">
          {PESTANAS.map((p) => (
            <Link
              key={p.id}
              href={`/coleccion?ver=${p.id}`}
              replace
              scroll={false}
              aria-current={p.id === ver ? 'page' : undefined}
              className={CLASE_CHIP}
            >
              {p.texto}
            </Link>
          ))}
        </nav>
        {ver === 'canciones' && <Canciones />}
        {ver === 'artistas' && <Artistas />}
        {ver === 'playlists' && <Playlists />}
      </Pagina>
    </>
  );
}

const Explorar = () => (
  <Link href="/explorar" className={CLASE_ENLACE_SUAVE}>
    Explorar música
  </Link>
);

async function Canciones() {
  const canciones =
    (await pedirApi('/coleccion/canciones', listaCancionesSchema)) ?? [];
  if (canciones.length === 0)
    return (
      <Vacio titulo="Todavía no has guardado canciones.">
        <p className="text-texto-secundario">
          Toca el corazón de una canción y quedará aquí.
        </p>
        <Explorar />
      </Vacio>
    );
  return <ListaCanciones canciones={canciones} />;
}

async function Artistas() {
  const artistas = (await pedirApi('/seguidos', listaArtistasSchema)) ?? [];
  if (artistas.length === 0)
    return (
      <Vacio titulo="Todavía no sigues a ningún artista.">
        <Explorar />
      </Vacio>
    );
  return <ListaArtistas artistas={artistas} />;
}

async function Playlists() {
  const playlists = (await pedirApi('/playlists', listaPlaylistsSchema)) ?? [];
  return (
    <div className="flex flex-col gap-6">
      <CrearPlaylist />
      {playlists.length === 0 ? (
        <p className="text-texto-secundario">
          Junta tus canciones favoritas en una lista propia.
        </p>
      ) : (
        <ListaPlaylists playlists={playlists} />
      )}
    </div>
  );
}
