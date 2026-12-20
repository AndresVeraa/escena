import type { ComponentType } from 'react';
import type { TemaReproductor } from '@escena/tipos';
import { CaseteAnimado } from './casete/CaseteAnimado';
import { TocadiscosAnimado } from './tocadiscos/TocadiscosAnimado';

/** Cada tema: su aparato animado y los textos que cambian según el aparato. */
export const TEMAS: Record<
  TemaReproductor,
  {
    Aparato: ComponentType<{ abierto: boolean }>;
    /** Para lectores de pantalla: por qué el sonido tarda un instante. */
    textoEspera: string;
    volver: string;
  }
> = {
  tocadiscos: {
    Aparato: TocadiscosAnimado,
    textoEspera: 'Bajando la aguja…',
    volver: 'Volver al tocadiscos',
  },
  casete: {
    Aparato: CaseteAnimado,
    textoEspera: 'Buscando la canción en la cinta…',
    volver: 'Volver al casete',
  },
};
