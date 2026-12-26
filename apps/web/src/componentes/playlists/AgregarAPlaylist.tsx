'use client';

import { useEffect, useState } from 'react';
import { listaPlaylistsSchema, type ResumenPlaylist } from '@escena/tipos';
import { Boton, Dialogo, IconoCandado, IconoMas } from '@/componentes/ui';
import { llamarApi } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { FormularioPlaylist } from './FormularioPlaylist';
import { PortadaPlaylist } from './PortadaPlaylist';

/** Hoja con las playlists de la persona. Elegir una agrega la canción. */
export function AgregarAPlaylist({
  cancion,
  alCerrar,
}: {
  cancion: { id: string; titulo: string };
  alCerrar: () => void;
}) {
  const { avisar } = useSesion();
  const [listas, setListas] = useState<ResumenPlaylist[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    void llamarApi('GET', '/playlists', { esquema: listaPlaylistsSchema }).then(
      (r) => (r.ok ? setListas(r.datos) : setError(r.mensaje)),
    );
  }, []);

  async function agregar(p: ResumenPlaylist) {
    const r = await llamarApi('POST', `/playlists/${p.id}/canciones`, {
      cuerpo: { cancionId: cancion.id },
    });
    if (!r.ok) return setError(r.mensaje);
    alCerrar();
    avisar(`«${cancion.titulo}» está en ${p.nombre}`);
  }

  return (
    <Dialogo
      titulo={creando ? 'Crear playlist' : 'Agregar a playlist'}
      alCerrar={alCerrar}
    >
      {creando ? (
        <FormularioPlaylist
          cancionId={cancion.id}
          alGuardar={() => {
            alCerrar();
            avisar('Playlist creada');
          }}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <Boton
            variante="suave"
            icono={<IconoMas />}
            onClick={() => setCreando(true)}
          >
            Nueva playlist
          </Boton>
          {error && (
            <p role="alert" className="text-error">
              {error}
            </p>
          )}
          {!listas && !error && <p role="status">Cargando tus playlists…</p>}
          <ul className="flex flex-col">
            {listas?.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => agregar(p)}
                  className="flex min-h-16 w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors duration-200 hover:bg-texto/6"
                >
                  <PortadaPlaylist portadas={p.portadas} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {p.nombre}
                    </span>
                    <span className="flex items-center gap-1 text-texto-secundario">
                      {!p.publica && <IconoCandado className="size-4" />}
                      {p.publica ? 'Pública' : 'Privada'} · {p.cantidad}{' '}
                      {p.cantidad === 1 ? 'canción' : 'canciones'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialogo>
  );
}
