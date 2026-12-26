'use client';

import { Boton, IconoPausa, IconoPlay } from '@/componentes/ui';
import {
  useReproductor,
  type CancionEnCola,
} from '@/componentes/reproductor/ReproductorProvider';
import { BotonGuardar } from '@/componentes/social/Marcas';
import { MenuCancion } from './MenuCancion';

/** Escuchar, Favorito y ⋯ en la página de una canción. */
export function AccionesCancion({ cancion }: { cancion: CancionEnCola }) {
  const { actual, reproduciendo, tocarDeLista } = useReproductor();
  const sonando = actual?.id === cancion.id && reproduciendo;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <Boton
        icono={sonando ? <IconoPausa /> : <IconoPlay />}
        onClick={() => tocarDeLista([cancion], cancion.id)}
      >
        {sonando ? 'Pausar' : 'Escuchar'}
      </Boton>
      <BotonGuardar cancion={cancion} conTexto />
      <MenuCancion cancion={cancion} />
    </div>
  );
}
