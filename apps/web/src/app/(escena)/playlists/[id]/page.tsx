import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina } from '@/componentes/navegacion/Pagina';
import { DetallePlaylist } from '@/componentes/playlists/DetallePlaylist';
import { buscarPlaylist } from '@/lib/servidor';

export async function generateMetadata({
  params,
}: PageProps<'/playlists/[id]'>): Promise<Metadata> {
  const p = await buscarPlaylist((await params).id);
  return {
    title: p?.nombre ?? 'Playlist',
    description: p?.descripcion || undefined,
    // Las hacen los oyentes: se comparten con enlace, no se ofrecen a buscadores.
    robots: { index: false, follow: false },
  };
}

export default async function PaginaPlaylist({
  params,
}: PageProps<'/playlists/[id]'>) {
  const playlist = await buscarPlaylist((await params).id);
  if (!playlist) notFound();
  return (
    <>
      <BarraSuperior volver="/coleccion?ver=playlists" titulo="Playlist" />
      <Pagina colores={playlist.canciones[0]?.artista.colores}>
        <DetallePlaylist playlist={playlist} />
      </Pagina>
    </>
  );
}
