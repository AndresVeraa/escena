'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { TEMAS_REPRODUCTOR, type TemaReproductor } from '@escena/tipos';

/**
 * El tema que eligió quien escucha, guardado en su equipo (no es un dato personal:
 * no sale del navegador). "artista" = cada perfil con el tema que eligió su artista.
 */
export type EleccionTema = 'artista' | TemaReproductor;

const CLAVE = 'escena:tema-del-reproductor';
const AVISO = 'escena:tema-cambiado';
/** Copia en memoria por si el navegador no deja guardar (dura hasta cerrar la página). */
let enMemoria: EleccionTema = 'artista';

function leer(): EleccionTema {
  try {
    const valor = window.localStorage.getItem(CLAVE);
    // Lo guardado se valida: podría venir alterado.
    return TEMAS_REPRODUCTOR.find((t) => t === valor) ?? 'artista';
  } catch {
    return enMemoria; // Almacenamiento bloqueado (modo privado estricto).
  }
}

function suscribir(avisar: () => void) {
  // "storage" avisa de cambios hechos en otras pestañas; AVISO, de los de esta.
  window.addEventListener('storage', avisar);
  window.addEventListener(AVISO, avisar);
  return () => {
    window.removeEventListener('storage', avisar);
    window.removeEventListener(AVISO, avisar);
  };
}

/** Tema que se ve: el que eligió quien escucha o, si no eligió, el del artista. */
export const temaQueSeVe = (
  eleccion: EleccionTema,
  delArtista: TemaReproductor,
): TemaReproductor => (eleccion === 'artista' ? delArtista : eleccion);

export function useEleccionTema() {
  const eleccion = useSyncExternalStore(suscribir, leer, () => 'artista');
  const elegir = useCallback((valor: EleccionTema) => {
    enMemoria = valor;
    try {
      if (valor === 'artista') window.localStorage.removeItem(CLAVE);
      else window.localStorage.setItem(CLAVE, valor);
    } catch {
      // Sin almacenamiento, queda la copia en memoria.
    }
    window.dispatchEvent(new Event(AVISO));
  }, []);
  return [eleccion as EleccionTema, elegir] as const;
}
