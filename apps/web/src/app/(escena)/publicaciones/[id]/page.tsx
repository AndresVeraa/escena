import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { paginaComentariosSchema } from '@escena/tipos';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina } from '@/componentes/navegacion/Pagina';
import { Comentarios } from '@/componentes/social/Comentarios';
import { TarjetaPublicacion } from '@/componentes/social/TarjetaPublicacion';
import { buscarPublicacion, pedirApi } from '@/lib/servidor';

type Props = PageProps<'/publicaciones/[id]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await buscarPublicacion((await params).id);
  if (!p) return { title: 'Publicación' };
  return {
    title: `Publicación de ${p.artista.nombre}`,
    description: p.texto.slice(0, 160) || undefined,
    robots:
      p.artista.esEjemplo || p.explicita
        ? { index: false, follow: false }
        : undefined,
  };
}

export default async function PaginaPublicacion({ params }: Props) {
  const p = await buscarPublicacion((await params).id);
  if (!p) notFound();
  const comentarios = p.bloqueo
    ? null
    : await pedirApi(
        `/publicaciones/${p.id}/comentarios`,
        paginaComentariosSchema,
      );
  return (
    <>
      <BarraSuperior volver={`/${p.artista.slug}`} titulo="Publicación" />
      <Pagina ancho="lectura" colores={p.artista.colores}>
        <h1 className="sr-only">Publicación de {p.artista.nombre}</h1>
        <TarjetaPublicacion
          key={`${p.id}-${p.miReaccion}-${p.reacciones}`}
          publicacion={p}
          abierta
        />
        {comentarios && (
          <Comentarios
            publicacionId={p.id}
            inicial={comentarios}
            cantidad={p.comentarios}
          />
        )}
      </Pagina>
    </>
  );
}
