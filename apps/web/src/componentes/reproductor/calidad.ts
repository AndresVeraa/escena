'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { z } from 'zod';

/**
 * Calidad del sonido que eligió quien escucha. Se guarda en su equipo, no en su cuenta:
 * en el celular se puede querer una y en el computador otra.
 */
const esquema = z.object({
  calidad: z.enum(['alta', 'sin-perdida']),
  /** Usar "Sin pérdida" solo con wifi. */
  soloWifi: z.boolean(),
});
export type PreferenciaCalidad = z.infer<typeof esquema>;

export const CALIDAD_INICIAL: PreferenciaCalidad = {
  calidad: 'alta',
  soloWifi: true,
};
const CLAVE = 'escena:calidad';
const AVISO = 'escena:calidad-cambiada';

let texto: string | null = null;
let valor = CALIDAD_INICIAL;

export function leerCalidad(): PreferenciaCalidad {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado !== texto) {
      texto = guardado;
      const r = esquema.safeParse(JSON.parse(guardado ?? 'null'));
      valor = r.success ? r.data : CALIDAD_INICIAL;
    }
  } catch {
    // Almacenamiento bloqueado o alterado: queda lo que haya en memoria.
  }
  return valor;
}

function suscribir(avisar: () => void) {
  window.addEventListener('storage', avisar);
  window.addEventListener(AVISO, avisar);
  return () => {
    window.removeEventListener('storage', avisar);
    window.removeEventListener(AVISO, avisar);
  };
}

export function useCalidad() {
  const actual = useSyncExternalStore(
    suscribir,
    leerCalidad,
    () => CALIDAD_INICIAL,
  );
  const elegir = useCallback((nueva: PreferenciaCalidad) => {
    valor = nueva;
    try {
      texto = JSON.stringify(nueva);
      localStorage.setItem(CLAVE, texto);
    } catch {
      // Dura hasta cerrar la página.
    }
    window.dispatchEvent(new Event(AVISO));
  }, []);
  return [actual, elegir] as const;
}

/** Tipo de conexión, si el navegador lo dice (Chrome en Android; Safari y Firefox, no). */
export type Conexion = 'wifi' | 'datos' | 'desconocida';

export function leerConexion(): Conexion {
  const tipo = (navigator as { connection?: { type?: string } }).connection
    ?.type;
  if (tipo === 'wifi' || tipo === 'ethernet') return 'wifi';
  if (tipo === 'cellular') return 'datos';
  return 'desconocida';
}

/**
 * Qué archivo suena. "Sin pérdida" solo si la canción lo tiene, la persona lo eligió, el
 * navegador lo reproduce y, con "Solo con wifi", si consta que hay wifi. Ante la duda,
 * calidad alta: nadie gasta datos sin saberlo.
 */
export function elegirFuente(
  cancion: { audioUrl: string | null; sinPerdidaUrl: string | null },
  { calidad, soloWifi }: PreferenciaCalidad,
  conexion: Conexion,
  reproduceFlac: boolean,
): { url: string | null; sinPerdida: boolean } {
  const sinPerdida =
    calidad === 'sin-perdida' &&
    cancion.sinPerdidaUrl !== null &&
    reproduceFlac &&
    (!soloWifi || conexion === 'wifi');
  return {
    url: sinPerdida ? cancion.sinPerdidaUrl : cancion.audioUrl,
    sinPerdida,
  };
}
