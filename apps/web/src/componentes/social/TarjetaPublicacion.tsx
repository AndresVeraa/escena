'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Publicacion } from '@escena/tipos';
import {
  Avatar,
  Boton,
  CLASE_BOTON_ICONO,
  Dialogo,
  IconoBandera,
  IconoBasura,
  IconoCandado,
  IconoComentario,
  IconoCompartir,
  IconoCorazon,
  IconoPausa,
  IconoPersona,
  IconoPlay,
  IconoPuntos,
  OpcionMenu,
} from '@/componentes/ui';
import { useReproductor } from '@/componentes/reproductor/ReproductorProvider';
import { llamarApi } from '@/lib/api';
import { compartir } from '@/lib/compartir';
import { useSesion } from '@/lib/sesion';
import { formatearTiempo } from '@/lib/tiempo';
import { HaceCuanto } from './HaceCuanto';
import { InsigniaFundador, InsigniaGratis } from './Insignias';
import { Reportar } from './Reportar';

/** Corazón con su cuenta. Cambia al instante y se deshace si la API no lo acepta. */
export function BotonReaccion({
  ruta,
  inicial,
  cantidad,
  de,
}: {
  ruta: string;
  inicial: boolean;
  cantidad: number;
  /** A qué se reacciona, para lectores de pantalla. */
  de: string;
}) {
  const { exigirCuenta, avisar } = useSesion();
  const [activa, setActiva] = useState(inicial);
  const [enviando, setEnviando] = useState(false);
  const total = cantidad + Number(activa) - Number(inicial);

  async function alternar() {
    if (!exigirCuenta() || enviando) return;
    setEnviando(true);
    setActiva(!activa);
    const r = await llamarApi(activa ? 'DELETE' : 'POST', `${ruta}/reaccion`);
    setEnviando(false);
    if (!r.ok) {
      setActiva(activa);
      avisar(r.mensaje);
    }
  }
  return (
    <button
      type="button"
      aria-pressed={activa}
      aria-label={`Me gusta ${de}, ${total} ${total === 1 ? 'reacción' : 'reacciones'}`}
      onClick={alternar}
      className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full px-2 font-semibold text-texto-secundario transition-[color,scale] duration-200 hover:text-texto active:scale-95"
    >
      <IconoCorazon
        relleno={activa}
        className={`size-5 ${activa ? 'text-reaccion' : ''}`}
      />
      {total}
    </button>
  );
}

export function TarjetaPublicacion({
  publicacion: p,
  abierta = false,
}: {
  publicacion: Publicacion;
  /** En su propia página: sin enlace a los comentarios, que están debajo. */
  abierta?: boolean;
}) {
  const router = useRouter();
  const { exigirCuenta, avisar, explicarBloqueo, estudio } = useSesion();
  const mia = estudio?.id === p.artista.id;
  const [dialogo, setDialogo] = useState<'menu' | 'reportar' | 'borrar' | null>(
    null,
  );
  const [borrada, setBorrada] = useState(false);
  const ruta = `/publicaciones/${p.id}`;
  const cerrar = () => setDialogo(null);

  async function borrar() {
    const r = await llamarApi('DELETE', `/estudio/publicaciones/${p.id}`);
    if (!r.ok) return avisar(r.mensaje);
    cerrar();
    avisar('Publicación eliminada');
    setBorrada(true);
    if (abierta) router.replace(`/${p.artista.slug}`);
    router.refresh();
  }
  if (borrada) return null;

  async function alCompartir() {
    const aviso = await compartir({
      ruta,
      titulo: `Publicación de ${p.artista.nombre} en Escena`,
    });
    if (aviso) avisar(aviso);
  }

  return (
    <article
      aria-label={`Publicación de ${p.artista.nombre}`}
      className="flex flex-col gap-4 rounded-lg bg-superficie p-4 md:p-5"
    >
      <header className="flex items-start gap-3">
        <Link
          href={`/${p.artista.slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="shrink-0"
        >
          <Avatar nombre={p.artista.nombre} colores={p.artista.colores} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              href={`/${p.artista.slug}`}
              className="-my-2 inline-flex min-h-11 items-center font-semibold hover:underline"
            >
              {p.artista.nombre}
            </Link>
            {p.artista.fundador && <InsigniaFundador />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <HaceCuanto fecha={p.fecha} />
            {p.artista.esEjemplo && (
              <span className="text-leyenda text-texto-secundario">
                · Ejemplo
              </span>
            )}
            {p.exclusiva && <InsigniaGratis />}
            {p.explicita && (
              <span className="rounded-sm bg-texto-secundario px-1.5 text-micro text-fondo">
                Explícito
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          aria-label="Más opciones de esta publicación"
          aria-haspopup="dialog"
          onClick={() => setDialogo('menu')}
          className={`-mt-1 -mr-2 ${CLASE_BOTON_ICONO}`}
        >
          <IconoPuntos />
        </button>
      </header>

      {p.bloqueo ? (
        <div className="flex flex-col items-start gap-3">
          <p className="flex items-center gap-2 text-texto-secundario">
            <IconoCandado className="size-5 shrink-0" />
            El artista marcó esta publicación como explícita.
          </p>
          <Boton variante="suave" onClick={() => explicarBloqueo(p.bloqueo!)}>
            Cómo verla
          </Boton>
        </div>
      ) : (
        <>
          {p.texto && (
            <p className="break-words whitespace-pre-line">{p.texto}</p>
          )}
          {p.foto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.foto.url}
              alt={p.foto.descripcion}
              loading="lazy"
              className="max-h-[32rem] w-full rounded-md object-cover"
            />
          )}
          {p.audio && <AudioDePublicacion audio={p.audio} />}
        </>
      )}

      {!p.bloqueo && (
        <footer className="-mx-2 -mb-2 flex items-center gap-2">
          {!abierta && (
            <Link
              href={`${ruta}#comentarios`}
              className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full px-2 font-semibold text-texto-secundario hover:text-texto"
            >
              <IconoComentario />
              {p.comentarios}
              <span className="sr-only">
                {p.comentarios === 1 ? 'comentario' : 'comentarios'}
              </span>
            </Link>
          )}
          <BotonReaccion
            ruta={ruta}
            inicial={p.miReaccion}
            cantidad={p.reacciones}
            de={`la publicación de ${p.artista.nombre}`}
          />
          <button
            type="button"
            onClick={alCompartir}
            className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full px-2 font-semibold text-texto-secundario hover:text-texto"
          >
            <IconoCompartir />
            Compartir
          </button>
        </footer>
      )}

      {dialogo === 'menu' && (
        <Dialogo titulo="Publicación" alCerrar={cerrar}>
          <ul>
            <OpcionMenu
              icono={<IconoPersona />}
              href={`/${p.artista.slug}`}
              onClick={cerrar}
            >
              Ir al artista
            </OpcionMenu>
            <OpcionMenu
              icono={<IconoCompartir />}
              onClick={() => {
                cerrar();
                void alCompartir();
              }}
            >
              Compartir
            </OpcionMenu>
            {mia ? (
              <OpcionMenu
                icono={<IconoBasura />}
                onClick={() => setDialogo('borrar')}
              >
                Eliminar
              </OpcionMenu>
            ) : (
              <OpcionMenu
                icono={<IconoBandera />}
                onClick={() => {
                  cerrar();
                  if (exigirCuenta()) setDialogo('reportar');
                }}
              >
                Reportar
              </OpcionMenu>
            )}
          </ul>
        </Dialogo>
      )}
      {dialogo === 'borrar' && (
        <Dialogo titulo="¿Eliminar la publicación?" alCerrar={cerrar}>
          <div className="flex flex-col gap-4">
            <p>También se borran sus comentarios. No se puede deshacer.</p>
            <Boton
              variante="secundario"
              icono={<IconoBasura />}
              onClick={() => void borrar()}
            >
              Eliminar
            </Boton>
            <Boton variante="suave" onClick={cerrar}>
              Cancelar
            </Boton>
          </div>
        </Dialogo>
      )}
      {dialogo === 'reportar' && (
        <Reportar
          objeto={{ tipo: 'publicacion', id: p.id }}
          alCerrar={cerrar}
        />
      )}
    </article>
  );
}

function AudioDePublicacion({
  audio,
}: {
  audio: NonNullable<Publicacion['audio']>;
}) {
  const { actual, reproduciendo, tocarDeLista } = useReproductor();
  const sonando = actual?.id === audio.id && reproduciendo;
  return (
    <div className="flex items-center gap-3 rounded-md bg-fondo/40 p-3">
      <button
        type="button"
        onClick={() => tocarDeLista([audio], audio.id)}
        aria-label={`${sonando ? 'Pausar' : 'Reproducir'} ${audio.titulo}`}
        className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-texto text-fondo transition-[scale] duration-200 active:scale-90"
      >
        {sonando ? <IconoPausa /> : <IconoPlay />}
      </button>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{audio.titulo}</span>
        <span className="text-texto-secundario">
          {audio.publicacionId ? 'Nota de voz' : audio.lanzamiento.titulo} ·{' '}
          {formatearTiempo(audio.duracionSegundos)}
        </span>
      </span>
      {!audio.publicacionId && (
        <Link
          href={`/${audio.artista.slug}/${audio.slug}`}
          className="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4"
        >
          Historia
          <span className="sr-only"> de {audio.titulo}</span>
        </Link>
      )}
    </div>
  );
}
