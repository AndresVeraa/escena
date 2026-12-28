import type { ArtistaPublico } from '@escena/tipos';
import {
  BotonCompartir,
  IconoBoleto,
  IconoBolsa,
  IconoExterno,
  IconoMaletin,
} from '@/componentes/ui';

const ENLACES = {
  boletas: { texto: 'Boletas', Icono: IconoBoleto },
  merch: { texto: 'Merch', Icono: IconoBolsa },
  contratar: { texto: 'Contratar', Icono: IconoMaletin },
  licenciar: { texto: 'Licenciar', Icono: IconoExterno },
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
        variante="suave"
      />
    );
  }
  const { texto, Icono } = ENLACES[boton.tipo];
  return (
    <a
      href={boton.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-12 items-center gap-2 rounded-full bg-superficie px-5 text-boton transition-[background-color,scale] duration-200 ease-estandar hover:bg-texto/14 active:scale-[0.97]"
    >
      <Icono />
      {texto}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}
