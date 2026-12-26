'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Boton, Dialogo, IconoMas } from '@/componentes/ui';
import { FormularioPlaylist } from './FormularioPlaylist';

export function CrearPlaylist() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton
        icono={<IconoMas />}
        onClick={() => setAbierto(true)}
        className="self-start"
      >
        Crear playlist
      </Boton>
      {abierto && (
        <Dialogo titulo="Crear playlist" alCerrar={() => setAbierto(false)}>
          <FormularioPlaylist
            alGuardar={(id) => {
              setAbierto(false);
              router.push(`/playlists/${id}`);
            }}
          />
        </Dialogo>
      )}
    </>
  );
}
