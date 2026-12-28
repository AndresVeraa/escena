import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  NOMBRES_ROL_CREADOR,
  paginaBeatsSchema,
  perfilParaCreadoresSchema,
} from '@escena/tipos';
import { PaginaEstudio, Panel } from '@/componentes/estudio/partes';
import { TarjetaBeat } from '@/componentes/estudio/TarjetaBeat';
import { SolicitarFecha } from '@/componentes/social/SolicitarFecha';
import {
  CLASE_ENLACE_SUAVE,
  IconoDescargar,
  IconoMensaje,
} from '@/componentes/ui';
import { buscarArtista, pedirApi } from '@/lib/servidor';

type Props = PageProps<'/estudio/creadores/[slug]'>;
export const metadata: Metadata = { title: 'Kit de prensa' };

/** Lo que otro creador u organizador necesita: beats, kit de prensa y contacto. */
export default async function PaginaCreador({ params }: Props) {
  const slug = encodeURIComponent((await params).slug);
  const [perfil, publico] = await Promise.all([
    pedirApi(`/estudio/creadores/${slug}`, perfilParaCreadoresSchema),
    buscarArtista(slug),
  ]);
  if (!perfil) notFound();
  const { creador, kit } = perfil;
  const beats = await pedirApi(
    `/estudio/beats?creador=${creador.id}`,
    paginaBeatsSchema,
  );
  const rango =
    kit.bpmMinimo && kit.bpmMaximo
      ? `${kit.bpmMinimo} a ${kit.bpmMaximo} BPM`
      : null;

  return (
    <PaginaEstudio
      titulo={creador.nombre}
      detalle={[
        creador.roles.map((r) => NOMBRES_ROL_CREADOR[r]).join(', '),
        creador.ciudad,
        rango,
      ]
        .filter(Boolean)
        .join(' · ')}
      acciones={
        <>
          <Link href={`/${creador.slug}`} className={CLASE_ENLACE_SUAVE}>
            Ver perfil público
          </Link>
          {perfil.mio ? (
            <Link href="/estudio/perfil" className={CLASE_ENLACE_SUAVE}>
              Editar
            </Link>
          ) : (
            <>
              <Link
                href={`/estudio/mensajes/escribir/${creador.id}`}
                className={CLASE_ENLACE_SUAVE}
              >
                <IconoMensaje />
                Mensaje
              </Link>
              {perfil.recibeFechas && <SolicitarFecha artista={creador} />}
            </>
          )}
        </>
      }
    >
      {publico && (publico.biografia || publico.biografiaCorta) && (
        <Panel titulo="Biografía">
          <p className="max-w-prose break-words whitespace-pre-line">
            {publico.biografia || publico.biografiaCorta}
          </p>
        </Panel>
      )}
      {beats && beats.total > 0 && (
        <section aria-labelledby="titulo-beats" className="flex flex-col gap-4">
          <h2 id="titulo-beats" className="text-h3">
            Beats
          </h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {beats.elementos.map((b) => (
              <li key={b.id}>
                <TarjetaBeat beat={b} sinCreador />
              </li>
            ))}
          </ul>
          {beats.siguiente && (
            <Link
              href={`/estudio/beats?creador=${creador.id}`}
              className={`self-start ${CLASE_ENLACE_SUAVE}`}
            >
              Ver los {beats.total}
            </Link>
          )}
        </section>
      )}
      <Panel titulo="Fotos de prensa">
        {kit.fotos.length === 0 ? (
          <p className="text-texto-secundario">No ha subido fotos de prensa.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {kit.fotos.map((f) => (
              <li key={f.id} className="flex flex-col gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={f.url}
                  alt={f.descripcion}
                  loading="lazy"
                  className="aspect-4/3 w-full rounded-md object-cover"
                />
                {f.descargable && (
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="inline-flex min-h-11 items-center gap-2 self-start font-semibold hover:underline"
                  >
                    <IconoDescargar />
                    Descargar
                    <span className="sr-only">: {f.descripcion}</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {kit.rider && (
        <Panel titulo="Rider técnico">
          <p className="max-w-prose break-words whitespace-pre-line">
            {kit.rider}
          </p>
        </Panel>
      )}
    </PaginaEstudio>
  );
}
