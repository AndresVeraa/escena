'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  BUSQUEDA_MINIMA,
  resultadosSchema,
  type Resultados,
} from '@escena/tipos';
import { ListaCanciones } from '@/componentes/canciones/FilaCancion';
import { Vacio } from '@/componentes/navegacion/Pagina';
import { Seccion } from '@/componentes/navegacion/Seccion';
import { ListaPlaylists } from '@/componentes/playlists/ListaPlaylists';
import { ListaArtistas } from '@/componentes/social/ListaArtistas';
import {
  Boton,
  CLASE_BOTON_ICONO,
  CLASE_CHIP,
  CLASE_ENLACE_SUAVE,
  IconoBuscar,
  IconoCerrar,
  IconoReloj,
} from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useRecientes } from './recientes';

/** Pausa al escribir antes de buscar. */
const PAUSA_MS = 250;

const PESTANAS = [
  { id: 'todo', texto: 'Todo' },
  { id: 'artistas', texto: 'Artistas' },
  { id: 'canciones', texto: 'Canciones' },
  { id: 'playlists', texto: 'Playlists' },
] as const;
type Pestana = (typeof PESTANAS)[number]['id'];

export function Buscador({ inicial }: { inicial: string }) {
  const [texto, setTexto] = useState(inicial);
  const [respuesta, setRespuesta] = useState<{
    q: string;
    datos: Resultados | null;
    error: string | null;
  } | null>(null);
  const [pestana, setPestana] = useState<Pestana>('todo');
  const { recientes, recordar, borrar } = useRecientes();
  const campo = useRef<HTMLInputElement>(null);
  const q = texto.trim();
  const buscable = q.length >= BUSQUEDA_MINIMA;

  useEffect(() => {
    // La dirección guarda la búsqueda: al volver atrás o recargar, sigue ahí.
    const url = buscable ? `/buscar?q=${encodeURIComponent(q)}` : '/buscar';
    window.history.replaceState(null, '', url);
    if (!buscable) return;
    let vigente = true;
    const t = setTimeout(async () => {
      const r = await llamarApi('GET', `/buscar?q=${encodeURIComponent(q)}`, {
        esquema: resultadosSchema,
      });
      // Si ya se escribió otra cosa, esta respuesta no sirve.
      if (!vigente) return;
      setRespuesta({
        q,
        datos: r.ok ? r.datos : null,
        error: r.ok ? null : r.mensaje,
      });
    }, PAUSA_MS);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [q, buscable]);

  const datos = buscable ? respuesta?.datos : null;
  const total = datos
    ? datos.artistas.length + datos.canciones.length + datos.playlists.length
    : 0;
  const alDia = respuesta?.q === q;
  const ver = (p: Pestana) => pestana === 'todo' || pestana === p;
  const enPestana = datos && pestana !== 'todo' ? datos[pestana].length : total;

  return (
    <div className="flex flex-col gap-8">
      <form
        method="post"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          recordar(q);
          campo.current?.blur();
        }}
        className="relative w-full max-w-2xl"
      >
        <IconoBuscar className="pointer-events-none absolute top-1/2 left-5 size-6 -translate-y-1/2 text-texto-secundario" />
        <input
          ref={campo}
          type="search"
          value={texto}
          maxLength={80}
          autoFocus
          autoComplete="off"
          enterKeyHint="search"
          aria-label="Buscar artistas, canciones o playlists"
          placeholder="Artistas, canciones o playlists"
          onChange={(e) => setTexto(e.target.value)}
          className="buscador h-14 w-full rounded-full bg-campo pr-14 pl-14 placeholder:text-texto-secundario"
        />
        {texto && (
          <button
            type="button"
            aria-label="Borrar lo escrito"
            onClick={() => {
              setTexto('');
              campo.current?.focus();
            }}
            className={`absolute top-1.5 right-1.5 ${CLASE_BOTON_ICONO}`}
          >
            <IconoCerrar />
          </button>
        )}
      </form>

      <p role="status" className="sr-only">
        {buscable && alDia && datos
          ? total === 0
            ? `Sin resultados para ${q}`
            : `${total} ${total === 1 ? 'resultado' : 'resultados'} para ${q}`
          : ''}
      </p>

      {!buscable &&
        (recientes.length > 0 ? (
          <Seccion titulo="Búsquedas recientes">
            <ul className="-mx-2 flex max-w-2xl flex-col">
              {recientes.map((r) => (
                <li key={r}>
                  <button
                    type="button"
                    onClick={() => setTexto(r)}
                    className="flex min-h-12 w-full items-center gap-3 rounded-md px-2 text-left transition-colors duration-200 hover:bg-texto/6"
                  >
                    <IconoReloj className="size-5 shrink-0 text-texto-secundario" />
                    <span className="truncate">{r}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-texto-secundario">
              Solo se guardan en este equipo.
            </p>
            <Boton variante="suave" onClick={borrar} className="self-start">
              Borrar historial
            </Boton>
          </Seccion>
        ) : (
          <p className="text-texto-secundario">
            Escribe un nombre, una canción o una ciudad.
          </p>
        ))}

      {buscable && respuesta?.error && alDia && (
        <p role="alert" className="text-error">
          {respuesta.error}
        </p>
      )}

      {datos && (
        // Tocar un resultado guarda la búsqueda en el historial.
        <div
          onClickCapture={() => recordar(q)}
          className={`flex flex-col gap-8 transition-opacity duration-200 ${alDia ? '' : 'opacity-60'}`}
        >
          {datos.sugerencia && (
            <p className="flex flex-wrap items-center gap-2">
              ¿Quisiste decir
              <button
                type="button"
                onClick={() => setTexto(datos.sugerencia!)}
                className="inline-flex min-h-11 items-center font-semibold text-accion underline underline-offset-4"
              >
                {datos.sugerencia}
              </button>
              ?
            </p>
          )}
          {total === 0 ? (
            <Vacio titulo={`No encontramos resultados para «${respuesta?.q}».`}>
              <p className="text-texto-secundario">
                Revisa cómo está escrito o prueba con otra palabra.
              </p>
              <Link href="/explorar" className={CLASE_ENLACE_SUAVE}>
                Explorar artistas
              </Link>
            </Vacio>
          ) : (
            <>
              <div
                role="group"
                aria-label="Mostrar"
                className="carrusel -mx-4 flex gap-2 overflow-x-auto px-4 py-1"
              >
                {PESTANAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={pestana === p.id}
                    onClick={() => setPestana(p.id)}
                    className={CLASE_CHIP}
                  >
                    {p.texto}
                  </button>
                ))}
              </div>
              {enPestana === 0 && (
                <p className="text-texto-secundario">
                  No hay{' '}
                  {PESTANAS.find((p) => p.id === pestana)?.texto.toLowerCase()}{' '}
                  para esta búsqueda.
                </p>
              )}
              {ver('artistas') && datos.artistas.length > 0 && (
                <Seccion titulo="Artistas">
                  <ListaArtistas artistas={datos.artistas} />
                </Seccion>
              )}
              {ver('canciones') && datos.canciones.length > 0 && (
                <Seccion titulo="Canciones">
                  <ListaCanciones canciones={datos.canciones} />
                </Seccion>
              )}
              {ver('playlists') && datos.playlists.length > 0 && (
                <Seccion titulo="Playlists">
                  <ListaPlaylists playlists={datos.playlists} conAutor />
                </Seccion>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
