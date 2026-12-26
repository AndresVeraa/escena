import { calcularEdad, MAYORIA_DE_EDAD, type Bloqueo } from '@escena/tipos';
import type { Sesion } from './sesion.js';

/** Quién mira algo público: decide qué se le muestra. Nunca sale del cliente. */
export type Lector = {
  /** null: visitante sin cuenta (o con la cuenta sin activar). */
  usuarioId: string | null;
  esMenor: boolean;
  verExplicito: boolean;
};

export const VISITANTE: Lector = {
  usuarioId: null,
  esMenor: false,
  verExplicito: false,
};

export function lectorDe(sesion: Sesion | null): Lector {
  if (!sesion) return VISITANTE;
  const esMenor = calcularEdad(sesion.fechaNacimiento) < MAYORIA_DE_EDAD;
  const activa = sesion.estado === 'activa';
  return {
    usuarioId: activa ? sesion.usuarioId : null,
    esMenor,
    verExplicito: activa && !esMenor && sesion.mostrarExplicito,
  };
}

/** A un menor el contenido explícito ni se le menciona. */
export const seOculta = (explicito: boolean, lector: Lector): boolean =>
  explicito && lector.esMenor;

/** Por qué no se entrega algo explícito, o null si se puede entregar. */
export function bloqueoDe(explicito: boolean, lector: Lector): Bloqueo | null {
  if (!explicito || lector.verExplicito) return null;
  return lector.usuarioId ? 'ajuste' : 'cuenta';
}
