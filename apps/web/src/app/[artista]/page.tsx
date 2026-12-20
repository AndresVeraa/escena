import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import { slugArtistaSchema, type ArtistaPublico } from '@escena/tipos';
import { BotonDinamico } from '@/componentes/perfil/BotonDinamico';
import { BotonEscuchar } from '@/componentes/perfil/BotonEscuchar';
import { EnlacesPlataformas } from '@/componentes/perfil/EnlacesPlataformas';
import { ListaCanciones } from '@/componentes/perfil/ListaCanciones';
import { PestanasPerfil } from '@/componentes/perfil/PestanasPerfil';
import {
  BotonCompartir,
  IconoEstrella,
  IconoUbicacion,
  Logo,
  Pildora,
  Tarjeta,
} from '@/componentes/ui';
import { buscarArtista } from '@/lib/artistas';
import { fechaCorta, fechaLarga, hora, proximas } from '@/lib/fechas';

/** Lee el nombre de la dirección. Con mayúsculas, redirige a la versión en minúsculas. */
async function artistaDeLaRuta(
  params: PageProps<'/[artista]'>['params'],
): Promise<ArtistaPublico> {
  const { artista: recibido } = await params;
  const texto = decodeURIComponent(recibido);
  if (texto !== texto.toLowerCase())
    permanentRedirect(`/${encodeURIComponent(texto.toLowerCase())}`);
  // Formato inválido o nombre reservado: no se le pregunta a la API.
  const slug = slugArtistaSchema.safeParse(texto);
  if (!slug.success) notFound();
  const artista = await buscarArtista(slug.data);
  if (!artista) notFound();
  return artista;
}

export async function generateMetadata({
  params,
}: PageProps<'/[artista]'>): Promise<Metadata> {
  const artista = await artistaDeLaRuta(params);
  return {
    title: artista.nombre,
    description: artista.biografiaCorta || `${artista.nombre} en Escena.`,
    // El artista de ejemplo no debe aparecer en buscadores.
    robots: artista.esEjemplo ? { index: false, follow: false } : undefined,
  };
}

export default async function PerfilArtista({
  params,
}: PageProps<'/[artista]'>) {
  const artista = await artistaDeLaRuta(params);
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const fechas = proximas(artista.fechas);
  const proxima = fechas[0];

  const sobreMi = (
    <div className="flex flex-col gap-4">
      {artista.biografia.split('\n\n').map((p) => (
        <p key={p.slice(0, 32)}>{p}</p>
      ))}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-texto-secundario">
        <dt>Ciudad</dt>
        <dd className="text-texto">{artista.ciudad}</dd>
        <dt>Géneros</dt>
        <dd className="text-texto">{artista.generos.join(', ')}</dd>
      </dl>
    </div>
  );

  const listaFechas =
    fechas.length === 0 ? (
      <p className="text-texto-secundario">
        No hay fechas anunciadas por ahora.
      </p>
    ) : (
      <ul className="flex flex-col gap-2">
        {fechas.map((f) => (
          <li
            key={f.id}
            className="flex flex-wrap items-center gap-4 rounded-lg border border-borde bg-superficie p-4"
          >
            <span
              className="flex w-14 flex-col items-center rounded-md bg-texto/10 py-1 font-display font-bold"
              aria-hidden="true"
            >
              {fechaCorta(f.fecha)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{f.lugar}</span>
              <span className="text-texto-secundario">
                <time dateTime={f.fecha}>
                  {fechaLarga(f.fecha)} · {hora(f.fecha)}
                </time>{' '}
                · {f.ciudad}
              </span>
            </span>
            {f.boletasUrl && (
              <a
                href={f.boletasUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center rounded-md border border-borde px-4 font-semibold hover:bg-texto/12"
              >
                Boletas
                <span className="sr-only">
                  {' '}
                  para {f.lugar} (se abre en otra pestaña)
                </span>
              </a>
            )}
          </li>
        ))}
      </ul>
    );

  return (
    <div className="perfil-artista flex min-h-dvh flex-col pb-24">
      {/* Colores del artista (ya validados como #RRGGBB). Con nonce para la CSP estricta. */}
      <style nonce={nonce}>
        {`.perfil-artista{--artista-primario:${artista.colores.primario};--artista-secundario:${artista.colores.secundario}}`}
      </style>

      <header className="vidrio sticky top-0 z-20 border-b border-borde bg-fondo/70">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
          <Link
            href="/"
            aria-label="Escena, ir al inicio"
            className="inline-flex min-h-11 items-center rounded-md"
          >
            <Logo tamano="sm" />
          </Link>
          {/* Si el botón elegido por el artista ya es Compartir, no se repite aquí. */}
          {artista.botonDinamico.tipo !== 'compartir' && (
            <BotonCompartir
              ruta={`/${artista.slug}`}
              titulo={`${artista.nombre} en Escena`}
              texto={`Escucha a ${artista.nombre} en Escena`}
            />
          )}
        </div>
      </header>

      <main className="flex-1">
        {/* Encabezado con el degradado del artista y el velo (al menos 50%) detrás del texto. */}
        <section className="degradado-artista" aria-labelledby="nombre-artista">
          <div className="bg-linear-to-b from-fondo/50 to-fondo">
            <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 pt-10 pb-8 md:flex-row md:items-end md:gap-8 md:px-6 md:pt-16">
              {/* <img> simple: next/image agrega estilos en línea que la CSP estricta bloquea. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={artista.fotoUrl}
                alt=""
                width={160}
                height={160}
                className="size-28 rounded-full border-2 border-borde md:size-40"
              />
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-2">
                  {artista.esEjemplo && (
                    <Pildora variante="destacada">Artista de ejemplo</Pildora>
                  )}
                  {artista.fundador && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-accion px-3 py-1 font-semibold text-sobre-accion">
                      <IconoEstrella className="size-4" />
                      Fundador
                    </span>
                  )}
                </div>
                <h1
                  id="nombre-artista"
                  className="text-display md:text-[3.5rem] md:leading-none"
                >
                  {artista.nombre}
                </h1>
                <p className="flex items-center gap-1 text-texto-secundario">
                  <IconoUbicacion className="size-4" />
                  {artista.ciudad} · {artista.generos.join(', ')}
                </p>
                {artista.biografiaCorta && (
                  <p className="max-w-prose">{artista.biografiaCorta}</p>
                )}
                {proxima && (
                  <p className="self-start rounded-full border border-borde bg-fondo/60 px-4 py-2 lg:hidden">
                    Próximo concierto:{' '}
                    <strong>{fechaCorta(proxima.fecha)}</strong> ·{' '}
                    {proxima.lugar}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <BotonEscuchar artista={artista} />
                  <BotonDinamico artista={artista} />
                </div>
                <EnlacesPlataformas
                  enlaces={artista.enlaces}
                  className="lg:hidden"
                />
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 md:px-6 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
          <PestanasPerfil
            etiqueta={`Secciones del perfil de ${artista.nombre}`}
            pestanas={[
              {
                id: 'musica',
                titulo: 'Música',
                contenido: <ListaCanciones artista={artista} />,
              },
              { id: 'fechas', titulo: 'Fechas', contenido: listaFechas },
              { id: 'sobre-mi', titulo: 'Sobre mí', contenido: sobreMi },
            ]}
          />

          {/* Escritorio: columna lateral fija con el próximo concierto y las plataformas. */}
          <aside
            className="hidden flex-col gap-4 self-start lg:sticky lg:top-20 lg:flex"
            aria-label="Datos rápidos"
          >
            {proxima && (
              <Tarjeta className="flex flex-col gap-2">
                <h2 className="text-h3">Próximo concierto</h2>
                <p className="font-semibold">{proxima.lugar}</p>
                <p className="text-texto-secundario">
                  <time dateTime={proxima.fecha}>
                    {fechaLarga(proxima.fecha)} · {hora(proxima.fecha)}
                  </time>
                  <br />
                  {proxima.ciudad}
                </p>
              </Tarjeta>
            )}
            {artista.enlaces.length > 0 && (
              <Tarjeta className="flex flex-col gap-3">
                <h2 className="text-h3">Escucha en:</h2>
                <EnlacesPlataformas enlaces={artista.enlaces} conNombre />
              </Tarjeta>
            )}
          </aside>
        </div>

        {artista.esEjemplo && (
          <p className="mx-auto max-w-6xl px-4 pb-6 text-texto-secundario md:px-6">
            Este perfil es de ejemplo: el artista no existe, el audio fue creado
            por computador y las imágenes son ilustraciones abstractas.
          </p>
        )}
      </main>
    </div>
  );
}
