'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { miCuentaSchema, type MiCuenta } from '@escena/tipos';
import { llamarApi } from './api';

export const pedirMiCuenta = () =>
  llamarApi('GET', '/cuentas/yo', { esquema: miCuentaSchema });

/** Pantalla que le corresponde a una cuenta: la que no está activa solo ve su estado. */
export const inicioDe = (cuenta: MiCuenta): string =>
  cuenta.estado === 'activa' ? '/ajustes' : '/cuenta-pendiente';

/**
 * La cuenta de quien mira una pantalla privada. Sin sesión lleva a /entrar y, si la
 * pantalla no le corresponde a su estado, a la suya. La protección de verdad está en la
 * API: esto solo evita mostrar una pantalla vacía.
 */
export function useMiCuenta(pantalla: '/ajustes' | '/cuenta-pendiente') {
  const router = useRouter();
  const [cuenta, setCuenta] = useState<MiCuenta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const r = await pedirMiCuenta();
    if (r.ok) {
      const suya = inicioDe(r.datos);
      if (suya === pantalla) {
        setError(null);
        setCuenta(r.datos);
      } else router.replace(suya);
    } else if (r.estado === 401) router.replace(`/entrar?volver=${pantalla}`);
    else setError(r.mensaje);
  }, [pantalla, router]);

  useEffect(() => {
    // Se carga al abrir la pantalla; el estado cambia cuando responde la API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  return { cuenta, setCuenta, error, recargar: cargar };
}

const suscribirHash = (avisar: () => void) => {
  window.addEventListener('hashchange', avisar);
  return () => window.removeEventListener('hashchange', avisar);
};

/**
 * El código de un enlace de correo, que va después de "#" (esa parte nunca se envía al
 * servidor). undefined mientras carga la página; "" si el enlace no trae código.
 */
export function useCodigoDelEnlace(): string | undefined {
  return useSyncExternalStore(
    suscribirHash,
    () => window.location.hash.slice(1),
    () => undefined,
  );
}
