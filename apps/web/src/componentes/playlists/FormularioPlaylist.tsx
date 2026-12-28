'use client';

import { useId, useState } from 'react';
import {
  crearPlaylistSchema,
  editarPlaylistSchema,
  type Playlist,
} from '@escena/tipos';
import { z } from 'zod';
import { Boton, Campo, Interruptor } from '@/componentes/ui';
import { alEnviar, Aviso, useFormulario } from '@/componentes/cuentas/partes';
import { llamarApi, type Resultado } from '@/lib/api';
import { validar } from '@/lib/formularios';
import { useSesion } from '@/lib/sesion';

const creadaSchema = z.object({ id: z.uuid() });

/** Crear o editar una playlist. Nace privada; una persona menor no puede hacerla pública. */
export function FormularioPlaylist({
  playlist,
  cancionId,
  alGuardar,
}: {
  playlist?: Playlist;
  cancionId?: string;
  alGuardar: (id: string) => void;
}) {
  const { cuenta } = useSesion();
  const [nombre, setNombre] = useState(playlist?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(playlist?.descripcion ?? '');
  const [publica, setPublica] = useState(playlist?.publica ?? false);
  const f = useFormulario();
  const id = useId();
  const esMenor = cuenta?.esMenor ?? false;

  async function guardar() {
    const campos = { nombre, descripcion: descripcion.trim(), publica };
    const r = await (async (): Promise<Resultado<{ id: string }> | null> => {
      if (playlist) {
        const { datos, errores } = validar(editarPlaylistSchema, campos);
        if (!datos) {
          f.setErrores(errores);
          return null;
        }
        return f.enviar(async () => {
          const editada = await llamarApi(
            'PATCH',
            `/playlists/${playlist.id}`,
            {
              cuerpo: datos,
            },
          );
          return editada.ok ? { ok: true, datos: playlist } : editada;
        });
      }
      const { datos, errores } = validar(crearPlaylistSchema, {
        ...campos,
        cancionId,
      });
      if (!datos) {
        f.setErrores(errores);
        return null;
      }
      return f.enviar(() =>
        llamarApi('POST', '/playlists', {
          cuerpo: datos,
          esquema: creadaSchema,
        }),
      );
    })();
    if (r?.ok) alGuardar(r.datos.id);
  }

  return (
    <form
      method="post"
      data-formulario={f.id}
      noValidate
      onSubmit={alEnviar(guardar)}
      className="flex flex-col gap-5"
    >
      <Campo
        etiqueta="Nombre"
        value={nombre}
        maxLength={60}
        onChange={(e) => setNombre(e.target.value)}
        error={f.errores.nombre}
      />
      <Campo
        etiqueta="Descripción (opcional)"
        value={descripcion}
        maxLength={300}
        onChange={(e) => setDescripcion(e.target.value)}
        error={f.errores.descripcion}
      />
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p id={`${id}-publica`} className="font-semibold">
            Pública
          </p>
          <p id={`${id}-detalle`} className="text-texto-secundario">
            {esMenor
              ? 'Hasta los 18 años, tus playlists son privadas.'
              : publica
                ? 'Cualquiera puede verla y encontrarla en la búsqueda, con tu nombre de usuario.'
                : 'Solo tú puedes verla.'}
          </p>
        </div>
        <Interruptor
          activo={publica}
          alCambiar={setPublica}
          etiquetadoPor={`${id}-publica`}
          descritoPor={`${id}-detalle`}
          desactivado={esMenor}
        />
      </div>
      {f.errorGeneral && <Aviso tipo="error">{f.errorGeneral}</Aviso>}
      <Boton type="submit" aria-disabled={f.enviando}>
        {f.enviando ? 'Guardando…' : playlist ? 'Guardar' : 'Crear playlist'}
      </Boton>
    </form>
  );
}
