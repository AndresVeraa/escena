import type { ArtistaPublico } from '@escena/tipos';
import {
  BotonCompartir,
  IconoBoleto,
  IconoBolsa,
  IconoMaletin,
} from '@/componentes/ui';

const ENLACES = {
  boletas: { texto: 'Boletas', Icono: IconoBoleto },
  merch: { texto: 'Merch', Icono: IconoBolsa },
  contratar: { texto: 'Contratar', Icono: IconoMaletin },
} as const;

/** El botón que el artista eligió junto a "Seguir": Boletas, Merch, Contratar o Compartir. */
export function BotonDinamico({ artista }: { artista: ArtistaPublico }) {
  const boton = artista.botonDinamico;
  if (boton.tipo === 'compartir') {
    return (
      <BotonCompartir
        ruta={`/${artista.slug}`}
        titulo={`${artista.nombre} en Escena`}
        texto={`Escucha a ${artista.nombre} en Escena`}
      />
    );
  }
  const { texto, Icono } = ENLACES[boton.tipo];
  return (
    <a
      href={boton.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-12 items-center gap-2 rounded-md border-[1.5px] border-borde bg-superficie px-5 text-boton hover:bg-texto/12"
    >
      <Icono />
      {texto}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}
