import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import {
  comunidadArtistaSchema,
  extrasPerfilSchema,
  slugArtistaSchema,
  type ArtistaPublico,
} from '@escena/tipos';
import { EncabezadoPerfil } from '@/componentes/perfil/EncabezadoPerfil';
import { EnlacesPlataformas } from '@/componentes/perfil/EnlacesPlataformas';
import {
  CancionesArtista,
  Discografia,
  LoNuevo,
  TituloSeccion,
} from '@/componentes/perfil/MusicaArtista';
import { ContarVisita, Sets } from '@/componentes/perfil/Extras';
import { ListaFechas } from '@/componentes/perfil/ListaFechas';
import { ListaCanciones } from '@/componentes/canciones/FilaCancion';
import { FondoArtista } from '@/componentes/navegacion/FondoArtista';
import { ListaPublicaciones } from '@/componentes/social/ListaPublicaciones';
import { ReportarArtista } from '@/componentes/social/ReportarArtista';
import { CLASE_ENLACE_SUAVE, IconoMaletin } from '@/componentes/ui';
import { proximas } from '@/lib/fechas';
import { buscarArtista, pedirApi } from '@/lib/servidor';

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
  const [comunidad, extras] = await Promise.all([
    pedirApi(`/comunidad/${artista.id}`, comunidadArtistaSchema),
    pedirApi(`/artistas/${artista.slug}/extras`, extrasPerfilSchema),
  ]);
  const fechas = proximas(artista.fechas);
  const esDj = artista.roles.includes('dj');
  const seccionFechas = (
    <section aria-labelledby="titulo-fechas" className="flex flex-col gap-2">
      <TituloSeccion id="titulo-fechas">Fechas</TituloSeccion>
      {fechas.length === 0 ? (
        <p className="text-texto-secundario">
          No hay fechas anunciadas por ahora.
        </p>
      ) : (
        <ListaFechas fechas={fechas} />
      )}
    </section>
  );

  return (
    <div className="relative isolate flex flex-1 flex-col pb-12">
      <FondoArtista colores={artista.colores} />
      <ContarVisita id={artista.id} />
      <EncabezadoPerfil
        artista={artista}
        seguidores={comunidad?.seguidores ?? 0}
      />

      <main
        id="contenido"
        tabIndex={-1}
        className="outline-none mx-auto grid w-full max-w-6xl gap-12 px-4 pt-10 md:px-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-16"
      >
        <div className="flex min-w-0 flex-col gap-12">
          {/* A un DJ lo buscan primero por dónde toca. */}
          {esDj && seccionFechas}
          {extras && extras.sets.length > 0 && (
            <section
              aria-labelledby="titulo-sets"
              className="flex flex-col gap-4"
            >
              <TituloSeccion id="titulo-sets">Sets</TituloSeccion>
              <Sets sets={extras.sets} />
            </section>
          )}
          <LoNuevo artista={artista} />
          {/* Quien solo produce o mezcla no necesita un "sin canciones". */}
          {(artista.lanzamientos.length > 0 ||
            artista.roles.includes('artista')) && (
            <CancionesArtista artista={artista} />
          )}
          <Discografia artista={artista} />
          {extras && extras.producciones.length > 0 && (
            <section
              aria-labelledby="titulo-producciones"
              className="flex flex-col gap-2"
            >
              <TituloSeccion id="titulo-producciones">
                Producciones
              </TituloSeccion>
              <p className="text-texto-secundario">
                Canciones de otros artistas en las que trabajó.
              </p>
              <ListaCanciones canciones={extras.producciones} />
            </section>
          )}

          {!esDj && seccionFechas}

          {comunidad && comunidad.publicaciones.elementos.length > 0 && (
            <section
              aria-labelledby="titulo-publicaciones"
              className="flex flex-col gap-4"
            >
              <TituloSeccion id="titulo-publicaciones">
                Publicaciones
              </TituloSeccion>
              <ListaPublicaciones
                inicial={comunidad.publicaciones}
                artistaId={artista.id}
              />
            </section>
          )}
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
              <EnlacesPlataformas
                enlaces={artista.enlaces}
                artistaId={artista.id}
                conNombre
              />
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
            <Link
              href={`/estudio/creadores/${artista.slug}`}
              className={`self-start ${CLASE_ENLACE_SUAVE}`}
            >
              <IconoMaletin />
              Para creadores y organizadores
            </Link>
            <ReportarArtista id={artista.id} />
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
