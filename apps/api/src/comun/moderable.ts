import type { BaseDatos } from '../base-datos/base-datos.js';

/** Lo que moderación necesita saber de algo reportado, sin conocer las tablas de nadie. */
export type Moderable = {
  /** La cuenta responsable. null en los artistas de ejemplo, que no tienen cuenta. */
  autorId: string | null;
  titulo: string;
  texto: string;
  ruta: string | null;
  explicito: boolean;
  oculto: boolean;
  archivos: { clase: 'imagen' | 'audio'; clave: string }[];
  /** Archivos subidos que hay que conservar mientras exista el caso. */
  medios: string[];
};

/** Lo implementa cada servicio dueño de algo que se puede reportar. */
export interface ConModeracion {
  paraModerar(id: string): Promise<Moderable | null>;
  moderar(
    db: BaseDatos,
    id: string,
    cambios: { oculto?: boolean; explicito?: boolean },
  ): Promise<void>;
}

/** Los que existan, en el formato del caso. */
export const archivosDe = (
  ...lista: ['imagen' | 'audio', string | null | undefined][]
): Moderable['archivos'] =>
  lista.flatMap(([clase, clave]) => (clave ? [{ clase, clave }] : []));

export const sinNulos = (ids: (string | null)[]): string[] =>
  ids.filter((id) => id !== null);
