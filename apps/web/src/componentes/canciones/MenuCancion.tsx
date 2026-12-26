'use client';

import { useState, type ReactNode } from 'react';
import {
  CLASE_BOTON_ICONO,
  Dialogo,
  IconoBandera,
  IconoCompartir,
  IconoLibro,
  IconoLista,
  IconoPersona,
  IconoPuntos,
  OpcionMenu,
} from '@/componentes/ui';
import { AgregarAPlaylist } from '@/componentes/playlists/AgregarAPlaylist';
import type { CancionEnCola } from '@/componentes/reproductor/ReproductorProvider';
import { Reportar } from '@/componentes/social/Reportar';
import { compartir } from '@/lib/compartir';
import { useSesion } from '@/lib/sesion';

export const rutaCancion = (c: CancionEnCola): string =>
  c.publicacionId
    ? `/publicaciones/${c.publicacionId}`
    : `/${c.artista.slug}/${c.slug}`;

/** "⋯" de una canción: agregar a playlist, historia y créditos, compartir, artista y reportar. */
export function MenuCancion({
  cancion,
  extra,
}: {
  cancion: CancionEnCola;
  /** Opciones propias de la lista (subir, bajar, quitar). Reciben cómo cerrar el menú. */
  extra?: (cerrar: () => void) => ReactNode;
}) {
  const { exigirCuenta, avisar } = useSesion();
  const [abierto, setAbierto] = useState<
    'menu' | 'playlist' | 'reportar' | null
  >(null);
  const cerrar = () => setAbierto(null);

  return (
    <>
      <button
        type="button"
        aria-label={`Más opciones de ${cancion.titulo}`}
        aria-haspopup="dialog"
        onClick={() => setAbierto('menu')}
        className={CLASE_BOTON_ICONO}
      >
        <IconoPuntos />
      </button>
      {abierto === 'menu' && (
        <Dialogo titulo={cancion.titulo} alCerrar={cerrar}>
          <ul className="flex flex-col">
            {extra?.(cerrar)}
            <OpcionMenu
              icono={<IconoLista />}
              onClick={() => {
                cerrar();
                if (exigirCuenta()) setAbierto('playlist');
              }}
            >
              Agregar a playlist
            </OpcionMenu>
            <OpcionMenu
              icono={<IconoLibro />}
              href={rutaCancion(cancion)}
              onClick={cerrar}
            >
              Ver historia y créditos
            </OpcionMenu>
            <OpcionMenu
              icono={<IconoPersona />}
              href={`/${cancion.artista.slug}`}
              onClick={cerrar}
            >
              Ir al artista
            </OpcionMenu>
            <OpcionMenu
              icono={<IconoCompartir />}
              onClick={async () => {
                cerrar();
                const aviso = await compartir({
                  ruta: rutaCancion(cancion),
                  titulo: `${cancion.titulo} · ${cancion.artista.nombre}`,
                });
                if (aviso) avisar(aviso);
              }}
            >
              Compartir
            </OpcionMenu>
            <OpcionMenu
              icono={<IconoBandera />}
              onClick={() => {
                cerrar();
                if (exigirCuenta()) setAbierto('reportar');
              }}
            >
              Reportar
            </OpcionMenu>
          </ul>
        </Dialogo>
      )}
      {abierto === 'playlist' && (
        <AgregarAPlaylist cancion={cancion} alCerrar={cerrar} />
      )}
      {abierto === 'reportar' && (
        <Reportar
          objeto={{ tipo: 'cancion', id: cancion.id }}
          alCerrar={cerrar}
        />
      )}
    </>
  );
}
