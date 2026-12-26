'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { z } from 'zod';

const CLAVE = 'escena:busquedas';
const AVISO = 'escena:busquedas-cambiadas';
const MAXIMO = 8;
const esquema = z.array(z.string().max(80)).max(MAXIMO);
const VACIAS: string[] = [];

let texto: string | null = null;
let lista = VACIAS;

function leer(): string[] {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado !== texto) {
      texto = guardado;
      const r = esquema.safeParse(JSON.parse(guardado ?? '[]'));
      lista = r.success ? r.data : VACIAS;
    }
  } catch {
    // Sin almacenamiento no hay historial.
  }
  return lista;
}

function escribir(nuevas: string[]) {
  try {
    if (nuevas.length === 0) localStorage.removeItem(CLAVE);
    else localStorage.setItem(CLAVE, JSON.stringify(nuevas));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(AVISO));
}

function suscribir(avisar: () => void) {
  window.addEventListener('storage', avisar);
  window.addEventListener(AVISO, avisar);
  return () => {
    window.removeEventListener('storage', avisar);
    window.removeEventListener(AVISO, avisar);
  };
}

/** Búsquedas recientes. Solo viven en este equipo: Escena no las guarda. */
export function useRecientes() {
  const recientes = useSyncExternalStore(suscribir, leer, () => VACIAS);
  const recordar = useCallback((q: string) => {
    const limpia = q.trim().slice(0, 80);
    if (limpia.length < 2) return;
    escribir(
      [
        limpia,
        ...leer().filter((x) => x.toLowerCase() !== limpia.toLowerCase()),
      ].slice(0, MAXIMO),
    );
  }, []);
  const borrar = useCallback(() => escribir([]), []);
  return { recientes, recordar, borrar };
}
