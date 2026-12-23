import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import { slugArtistaSchema, type ArtistaPublico } from '@escena/tipos';
import { EncabezadoPerfil } from '@/componentes/perfil/EncabezadoPerfil';
import { EnlacesPlataformas } from '@/componentes/perfil/EnlacesPlataformas';
import {
  CancionesArtista,
  Discografia,
  LoNuevo,
  TituloSeccion,
} from '@/componentes/perfil/MusicaArtista';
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

/**
 * Perfil del artista (docs/patrones-de-diseno.md, sección 4): una sola página que se
 * desliza, sin pestañas ni cajas. Las secciones se separan con espacio y tamaño de letra.
 */
export default async function PerfilArtista({
  params,
}: PageProps<'/[artista]'>) {
  const artista = await artistaDeLaRuta(params);
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const fechas = proximas(artista.fechas);

  return (
    <div className="perfil-artista relative isolate flex min-h-dvh flex-col pb-32">
      {/* Colores del artista (ya validados como #RRGGBB). Con nonce para la CSP estricta. */}
      <style nonce={nonce}>
        {`.perfil-artista{--artista-primario:${artista.colores.primario};--artista-secundario:${artista.colores.secundario}}`}
      </style>
      {/* La página entera toma los colores del artista, que se apagan hacia abajo hasta
          el fondo. Con velo del 55%: también hay texto encima (secciones). */}
      <div
        aria-hidden="true"
        className="degradado-artista pointer-events-none absolute inset-x-0 top-0 -z-10 h-[140vh] mask-b-from-40% mask-b-to-100%"
      >
        <div className="absolute inset-0 bg-fondo/55" />
      </div>

      <EncabezadoPerfil artista={artista} />

      <main className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-10 md:px-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-16">
        <div className="flex min-w-0 flex-col gap-12">
          <LoNuevo artista={artista} />
          <CancionesArtista artista={artista} />
          <Discografia artista={artista} />

          <section
            aria-labelledby="titulo-fechas"
            className="flex flex-col gap-2"
          >
            <TituloSeccion id="titulo-fechas">Fechas</TituloSeccion>
            {fechas.length === 0 ? (
              <p className="text-texto-secundario">
                No hay fechas anunciadas por ahora.
              </p>
            ) : (
              <ul className="-mx-2 flex flex-col">
                {fechas.map((f) => (
                  <li
                    key={f.id}
                    className="flex flex-wrap items-center gap-4 rounded-md p-2"
                  >
                    <span
                      className="flex size-14 shrink-0 flex-col items-center justify-center rounded-md bg-superficie font-display text-h3 leading-none"
                      aria-hidden="true"
                    >
                      {fechaCorta(f.fecha)
                        .split(' ')
                        .map((parte, i) => (
                          <span
                            key={parte}
                            className={
                              i === 1
                                ? 'text-leyenda uppercase text-texto-secundario'
                                : ''
                            }
                          >
                            {parte}
                          </span>
                        ))}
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
                        className="inline-flex h-11 items-center rounded-full bg-superficie px-5 font-semibold transition-colors duration-200 hover:bg-texto/14"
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
            )}
          </section>
        </div>

        {/* En computador, columna lateral; en celular y tableta, va al final. */}
        <aside
          aria-label={`Sobre ${artista.nombre}`}
          className="flex flex-col gap-12 self-start xl:sticky xl:top-24"
        >
          {artista.enlaces.length > 0 && (
            <section
              aria-labelledby="titulo-escucha-en"
              className="hidden flex-col gap-4 xl:flex"
            >
              <TituloSeccion id="titulo-escucha-en">Escucha en</TituloSeccion>
              <EnlacesPlataformas enlaces={artista.enlaces} conNombre />
            </section>
          )}
          <section
            aria-labelledby="titulo-sobre"
            className="flex flex-col gap-4"
          >
            <TituloSeccion id="titulo-sobre">Sobre el artista</TituloSeccion>
            <div className="overflow-hidden rounded-lg bg-superficie">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={artista.fotoUrl}
                alt=""
                width={640}
                height={360}
                className="aspect-video w-full object-cover"
              />
              <div className="flex flex-col gap-4 p-4">
                {artista.biografia.split('\n\n').map((p) => (
                  <p key={p.slice(0, 32)}>{p}</p>
                ))}
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-texto-secundario">
                  <dt>Ciudad</dt>
                  <dd className="text-texto">{artista.ciudad}</dd>
                  <dt>Géneros</dt>
                  <dd className="text-texto">{artista.generos.join(', ')}</dd>
                </dl>
              </div>
            </div>
          </section>
        </aside>
      </main>

      {artista.esEjemplo && (
        <p className="mx-auto w-full max-w-6xl px-4 pt-12 text-texto-secundario md:px-6">
          Este perfil es de ejemplo: el artista no existe, el audio fue creado
          por computador y las imágenes son solo de muestra.
        </p>
      )}
    </div>
  );
}
