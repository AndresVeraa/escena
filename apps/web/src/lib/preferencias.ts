'use client';

import { useSyncExternalStore } from 'react';

function suscribirConsulta(consulta: string) {
  return (avisar: () => void) => {
    const lista = window.matchMedia(consulta);
    lista.addEventListener('change', avisar);
    return () => lista.removeEventListener('change', avisar);
  };
}

const consultaMovimiento = '(prefers-reduced-motion: reduce)';
const suscribirMovimiento = suscribirConsulta(consultaMovimiento);

/** ¿La persona pidió "reducir movimiento" en su sistema? En el servidor se asume que sí (lo más seguro). */
export function usePrefiereMenosMovimiento(): boolean {
  return useSyncExternalStore(
    suscribirMovimiento,
    () => window.matchMedia(consultaMovimiento).matches,
    () => true,
  );
}

function suscribirVisibilidad(avisar: () => void) {
  document.addEventListener('visibilitychange', avisar);
  return () => document.removeEventListener('visibilitychange', avisar);
}

/** ¿La pestaña está a la vista? (Con la pantalla bloqueada o en otra pestaña, no.) */
export function usePaginaVisible(): boolean {
  return useSyncExternalStore(
    suscribirVisibilidad,
    () => document.visibilityState === 'visible',
    () => true,
  );
}
