'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Playlist } from '@escena/tipos';
import { FilaCancion } from '@/componentes/canciones/FilaCancion';
import { Vacio } from '@/componentes/navegacion/Pagina';
import {
  useReproductor,
  type CancionEnCola,
} from '@/componentes/reproductor/ReproductorProvider';
import { Reportar } from '@/componentes/social/Reportar';
import {
  Boton,
  BotonCompartir,
  CLASE_BOTON_ICONO,
  CLASE_ENLACE_SUAVE,
  Dialogo,
  IconoAleatorio,
  IconoArrastrar,
  IconoBajar,
  IconoBandera,
  IconoBasura,
  IconoCandado,
  IconoLapiz,
  IconoPlay,
  IconoPuntos,
  IconoSubir,
  OpcionMenu,
  unirClases,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { FormularioPlaylist } from './FormularioPlaylist';
import { PortadaPlaylist } from './PortadaPlaylist';
import { mezclar, mover } from './orden';

export function DetallePlaylist({ playlist: p }: { playlist: Playlist }) {
  const router = useRouter();
  const { avisar, exigirCuenta } = useSesion();
  const { reproducir } = useReproductor();
  const [previa, setPrevia] = useState(p);
  const [canciones, setCanciones] = useState(p.canciones);
  const [dialogo, setDialogo] = useState<
    'menu' | 'editar' | 'eliminar' | 'reportar' | null
  >(null);
  const cerrar = () => setDialogo(null);
  if (previa !== p) {
    setPrevia(p);
    setCanciones(p.canciones);
  }

  async function guardarOrden(nuevas: CancionEnCola[]) {
    if (nuevas.every((c, i) => c.id === p.canciones[i]?.id)) return;
    const r = await llamarApi('PATCH', `/playlists/${p.id}/orden`, {
      cuerpo: { canciones: nuevas.map((c) => c.id) },
    });
    if (!r.ok) {
      setCanciones(p.canciones);
      avisar(r.mensaje);
    } else router.refresh();
  }

  function moverA(desde: number, hasta: number) {
    const nuevas = mover(canciones, desde, hasta);
    setCanciones(nuevas);
    void guardarOrden(nuevas);
  }

  async function quitar(c: CancionEnCola) {
    setCanciones((todas) => todas.filter((x) => x.id !== c.id));
    const r = await llamarApi('DELETE', `/playlists/${p.id}/canciones/${c.id}`);
    avisar(r.ok ? `Quitaste «${c.titulo}»` : r.mensaje);
    router.refresh();
  }

  async function eliminar() {
    const r = await llamarApi('DELETE', `/playlists/${p.id}`);
    if (!r.ok) return avisar(r.mensaje);
    avisar('Playlist eliminada');
    router.replace('/coleccion?ver=playlists');
    router.refresh();
  }

  return (
    <div className="grid gap-10 xl:grid-cols-[20rem_minmax(0,1fr)] xl:gap-12">
      <div className="flex flex-col gap-5 self-start xl:sticky xl:top-24">
        <div className="flex items-end gap-5 xl:flex-col xl:items-start">
          <PortadaPlaylist
            portadas={p.portadas}
            className="size-32 rounded-lg shadow-md md:size-48 xl:size-72"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="flex items-center gap-1 text-texto-secundario">
              {!p.publica && <IconoCandado className="size-4" />}
              Playlist {p.publica ? 'pública' : 'privada'}
            </p>
            <h1 className="text-h2 break-words md:text-h1">{p.nombre}</h1>
            <p className="text-texto-secundario">
              De {p.autor} · {canciones.length}{' '}
              {canciones.length === 1 ? 'canción' : 'canciones'}
            </p>
          </div>
        </div>
        {p.descripcion && <p className="break-words">{p.descripcion}</p>}
        <div className="flex flex-wrap items-center gap-3">
          {canciones.length > 0 && (
            <>
              <Boton
                icono={<IconoPlay />}
                onClick={() => reproducir(canciones)}
              >
                Reproducir
              </Boton>
              <Boton
                variante="suave"
                icono={<IconoAleatorio />}
                onClick={() => reproducir(mezclar(canciones))}
              >
                Aleatorio
              </Boton>
            </>
          )}
          {p.publica && (
            <BotonCompartir
              ruta={`/playlists/${p.id}`}
              titulo={`${p.nombre} · Playlist en Escena`}
              variante="suave"
            />
          )}
          <button
            type="button"
            aria-label="Más opciones de la playlist"
            aria-haspopup="dialog"
            onClick={() => setDialogo('menu')}
            className={CLASE_BOTON_ICONO}
          >
            <IconoPuntos />
          </button>
        </div>
      </div>

      {canciones.length === 0 ? (
        <Vacio titulo="Esta playlist está vacía.">
          {p.mia && (
            <>
              <p className="text-texto-secundario">
                Agrega canciones desde su menú «⋯».
              </p>
              <Link href="/explorar" className={CLASE_ENLACE_SUAVE}>
                Explorar música
              </Link>
            </>
          )}
        </Vacio>
      ) : (
        <Canciones
          canciones={canciones}
          mia={p.mia}
          alCambiar={setCanciones}
          alSoltar={guardarOrden}
          moverA={moverA}
          quitar={quitar}
        />
      )}

      {dialogo === 'menu' && (
        <Dialogo titulo={p.nombre} alCerrar={cerrar}>
          <ul>
            {p.mia ? (
              <>
                <OpcionMenu
                  icono={<IconoLapiz />}
                  onClick={() => setDialogo('editar')}
                >
                  Editar
                </OpcionMenu>
                <OpcionMenu
                  icono={<IconoBasura />}
                  destacada
                  onClick={() => setDialogo('eliminar')}
                >
                  Eliminar playlist
                </OpcionMenu>
              </>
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
      {dialogo === 'editar' && (
        <Dialogo titulo="Editar playlist" alCerrar={cerrar}>
          <FormularioPlaylist
            playlist={p}
            alGuardar={() => {
              cerrar();
              avisar('Cambios guardados');
              router.refresh();
            }}
          />
        </Dialogo>
      )}
      {dialogo === 'eliminar' && (
        <Dialogo titulo="¿Eliminar esta playlist?" alCerrar={cerrar}>
          <p className="mb-4">
            Se borra «{p.nombre}». Las canciones siguen en Escena.
          </p>
          <div className="flex flex-wrap gap-3">
            <Boton
              variante="secundario"
              icono={<IconoBasura />}
              onClick={eliminar}
            >
              Eliminar
            </Boton>
            <Boton variante="suave" onClick={cerrar}>
              Conservar
            </Boton>
          </div>
        </Dialogo>
      )}
      {dialogo === 'reportar' && (
        <Reportar objeto={{ tipo: 'playlist', id: p.id }} alCerrar={cerrar} />
      )}
    </div>
  );
}

function Canciones({
  canciones,
  mia,
  alCambiar,
  alSoltar,
  moverA,
  quitar,
}: {
  canciones: CancionEnCola[];
  mia: boolean;
  alCambiar: (nuevas: CancionEnCola[]) => void;
  alSoltar: (nuevas: CancionEnCola[]) => void;
  moverA: (desde: number, hasta: number) => void;
  quitar: (c: CancionEnCola) => void;
}) {
  const lista = useRef<HTMLOListElement>(null);
  const [arrastrada, setArrastrada] = useState<string | null>(null);
  const vivas = useRef({ canciones, alCambiar, alSoltar });
  useEffect(() => {
    vivas.current = { canciones, alCambiar, alSoltar };
  });

  // Mientras se arrastra, la canción toma el lugar de la fila que tenga debajo. Se
  // escucha en la ventana: al cambiar de lugar, el botón se mueve dentro de la página.
  useEffect(() => {
    if (!arrastrada) return;
    const alMover = (e: PointerEvent) => {
      const { canciones: todas, alCambiar: cambiar } = vivas.current;
      const filas = [...(lista.current?.children ?? [])];
      const desde = todas.findIndex((c) => c.id === arrastrada);
      const hasta = filas.findIndex((f) => {
        const r = f.getBoundingClientRect();
        return e.clientY >= r.top && e.clientY < r.bottom;
      });
      if (hasta >= 0 && hasta !== desde) cambiar(mover(todas, desde, hasta));
      // Cerca del borde, la página acompaña.
      if (e.clientY < 120) window.scrollBy(0, -12);
      else if (e.clientY > window.innerHeight - 180) window.scrollBy(0, 12);
    };
    const alTerminar = () => {
      setArrastrada(null);
      vivas.current.alSoltar(vivas.current.canciones);
    };
    window.addEventListener('pointermove', alMover);
    window.addEventListener('pointerup', alTerminar);
    window.addEventListener('pointercancel', alTerminar);
    return () => {
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alTerminar);
      window.removeEventListener('pointercancel', alTerminar);
    };
  }, [arrastrada]);

  return (
    <ol ref={lista} className="-mx-2 flex min-w-0 flex-col">
      {canciones.map((c, i) => (
        <li
          key={c.id}
          className={unirClases(
            'rounded-md',
            arrastrada === c.id && 'bg-superficie shadow-md ring-2 ring-accion',
          )}
        >
          <FilaCancion
            cancion={c}
            cola={canciones}
            antes={
              mia && canciones.length > 1 ? (
                // Con el dedo o el mouse; con teclado y lector de pantalla, las opciones
                // "Subir" y "Bajar" del menú hacen lo mismo.
                <span
                  aria-hidden="true"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setArrastrada(c.id);
                  }}
                  className="inline-flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-texto-secundario"
                >
                  <IconoArrastrar />
                </span>
              ) : undefined
            }
            menu={
              mia
                ? (cerrar) => (
                    <>
                      {i > 0 && (
                        <OpcionMenu
                          icono={<IconoSubir />}
                          onClick={() => {
                            cerrar();
                            moverA(i, i - 1);
                          }}
                        >
                          Subir un lugar
                        </OpcionMenu>
                      )}
                      {i < canciones.length - 1 && (
                        <OpcionMenu
                          icono={<IconoBajar />}
                          onClick={() => {
                            cerrar();
                            moverA(i, i + 1);
                          }}
                        >
                          Bajar un lugar
                        </OpcionMenu>
                      )}
                      <OpcionMenu
                        icono={<IconoBasura />}
                        destacada
                        onClick={() => {
                          cerrar();
                          quitar(c);
                        }}
                      >
                        Quitar de la playlist
                      </OpcionMenu>
                    </>
                  )
                : undefined
            }
          />
        </li>
      ))}
    </ol>
  );
}
