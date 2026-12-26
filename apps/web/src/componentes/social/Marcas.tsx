'use client';

import {
  Boton,
  CLASE_BOTON_ICONO,
  IconoCheck,
  IconoCorazon,
  IconoMas,
} from '@/componentes/ui';
import { useSesion } from '@/lib/sesion';

export function BotonSeguir({
  artista,
  className,
}: {
  artista: { id: string; nombre: string };
  className?: string;
}) {
  const { tiene, alternarMarca } = useSesion();
  const siguiendo = tiene('artistas', artista.id);
  return (
    <Boton
      variante="suave"
      icono={siguiendo ? <IconoCheck /> : <IconoMas />}
      aria-pressed={siguiendo}
      aria-label={`Seguir a ${artista.nombre}`}
      onClick={() => alternarMarca('artistas', artista.id)}
      className={className}
    >
      {siguiendo ? 'Siguiendo' : 'Seguir'}
    </Boton>
  );
}

/** Corazón para guardar una canción en Mi colección. */
export function BotonGuardar({
  cancion,
  conTexto = false,
}: {
  cancion: { id: string; titulo: string };
  conTexto?: boolean;
}) {
  const { tiene, alternarMarca } = useSesion();
  const guardada = tiene('canciones', cancion.id);
  const icono = (
    <IconoCorazon
      relleno={guardada}
      className={`size-5 ${guardada ? 'text-reaccion' : ''}`}
    />
  );
  const alTocar = () => alternarMarca('canciones', cancion.id);
  if (conTexto)
    return (
      <Boton
        variante="suave"
        icono={icono}
        aria-pressed={guardada}
        onClick={alTocar}
      >
        Favorito
      </Boton>
    );
  return (
    <button
      type="button"
      aria-pressed={guardada}
      aria-label={`Guardar ${cancion.titulo} en Mi colección`}
      onClick={alTocar}
      className={CLASE_BOTON_ICONO}
    >
      {icono}
    </button>
  );
}
