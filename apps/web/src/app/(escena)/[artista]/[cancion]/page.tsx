import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  NOMBRES_CREDITO,
  NOMBRES_TIPO_LANZAMIENTO,
  slugArtistaSchema,
  TIPOS_CREDITO,
  type Credito,
} from '@escena/tipos';
import { AccionesCancion } from '@/componentes/canciones/AccionesCancion';
import { MarcaExplicito } from '@/componentes/canciones/FilaCancion';
import { BarraSuperior } from '@/componentes/navegacion/Marco';
import { Pagina } from '@/componentes/navegacion/Pagina';
import { Seccion } from '@/componentes/navegacion/Seccion';
import { EnlacesPlataformas } from '@/componentes/perfil/EnlacesPlataformas';
import { InsigniaFundador } from '@/componentes/social/Insignias';
import { Avatar } from '@/componentes/ui';
import { buscarCancion } from '@/lib/servidor';
import { formatearTiempo } from '@/lib/tiempo';

type Props = PageProps<'/[artista]/[cancion]'>;

async function leer(params: Props['params']) {
  const { artista, cancion } = await params;
  const slug = slugArtistaSchema.safeParse(decodeURIComponent(artista));
  const pagina =
    slug.success &&
    (await buscarCancion(slug.data, decodeURIComponent(cancion).toLowerCase()));
  if (!pagina) notFound();
  return pagina;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cancion } = await leer(params);
  return {
    title: `${cancion.titulo} · ${cancion.artista.nombre}`,
    description:
      cancion.historia?.slice(0, 160) ??
      `Escucha «${cancion.titulo}» de ${cancion.artista.nombre} en Escena.`,
    robots: cancion.artista.esEjemplo
      ? { index: false, follow: false }
      : undefined,
  };
}

export default async function PaginaCancion({ params }: Props) {
  const { cancion, fecha, enlaces, creditos } = await leer(params);
  const { artista, lanzamiento } = cancion;

  return (
    <>
      <BarraSuperior volver={`/${artista.slug}`} titulo="Canción" />
      <Pagina colores={artista.colores}>
        <section
          aria-labelledby="titulo-cancion"
          className="flex flex-col gap-6 md:flex-row md:items-end md:gap-8"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cancion.portadaUrl}
            alt=""
            width={288}
            height={288}
            className="aspect-square w-56 rounded-lg object-cover shadow-md md:w-72"
          />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
            <h1
              id="titulo-cancion"
              className="text-h1 break-words md:text-display"
            >
              {cancion.titulo}
            </h1>
            <Link
              href={`/${artista.slug}`}
              className="flex min-h-11 items-center gap-3 rounded-md font-semibold hover:underline"
            >
              <Avatar
                nombre={artista.nombre}
                colores={artista.colores}
                tamano="sm"
              />
              {artista.nombre}
              {artista.fundador && <InsigniaFundador compacta />}
            </Link>
            <p className="flex flex-wrap items-center gap-2 text-texto-secundario">
              {cancion.explicito && <MarcaExplicito />}
              {NOMBRES_TIPO_LANZAMIENTO[lanzamiento.tipo]}{' '}
              {lanzamiento.titulo !== cancion.titulo && lanzamiento.titulo} ·{' '}
              {fecha.slice(0, 4)} · {formatearTiempo(cancion.duracionSegundos)}
            </p>
            <AccionesCancion cancion={cancion} />
          </div>
        </section>

        <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-16">
          <Seccion titulo="La historia detrás de la canción">
            {cancion.historia ? (
              <div className="flex max-w-prose flex-col gap-4">
                {cancion.historia.split('\n\n').map((p) => (
                  <p key={p.slice(0, 32)}>{p}</p>
                ))}
              </div>
            ) : (
              <p className="text-texto-secundario">
                {artista.nombre} todavía no ha contado la historia de esta
                canción.
              </p>
            )}
          </Seccion>
          <div className="flex flex-col gap-12">
            {creditos.length > 0 && (
              <Seccion titulo="Créditos">
                <Creditos creditos={creditos} />
              </Seccion>
            )}
            {enlaces.length > 0 && (
              <Seccion titulo="Escucha en">
                <EnlacesPlataformas
                  enlaces={enlaces}
                  artistaId={artista.id}
                  conNombre
                />
              </Seccion>
            )}
          </div>
        </div>
        {artista.esEjemplo && (
          <p className="text-texto-secundario">
            Artista de ejemplo: la canción y las personas de los créditos no
            existen.
          </p>
        )}
      </Pagina>
    </>
  );
}

function Creditos({ creditos }: { creditos: Credito[] }) {
  return (
    <dl className="flex flex-col gap-4">
      {TIPOS_CREDITO.map((tipo) => {
        const suyos = creditos.filter((c) => c.tipo === tipo);
        if (suyos.length === 0) return null;
        return (
          <div key={tipo}>
            <dt className="text-texto-secundario">{NOMBRES_CREDITO[tipo]}</dt>
            {suyos.map((c) => (
              <dd
                key={c.nombre}
                className="flex min-h-11 flex-wrap items-center gap-x-3 font-semibold"
              >
                {c.artistaSlug && !c.pendiente ? (
                  <Link
                    href={`/${c.artistaSlug}`}
                    className="inline-flex min-h-11 items-center underline underline-offset-4"
                  >
                    {c.nombre}
                  </Link>
                ) : (
                  c.nombre
                )}
                {c.pendiente && (
                  <span className="font-normal text-texto-secundario">
                    Pendiente de confirmar
                  </span>
                )}
              </dd>
            ))}
          </div>
        );
      })}
    </dl>
  );
}
