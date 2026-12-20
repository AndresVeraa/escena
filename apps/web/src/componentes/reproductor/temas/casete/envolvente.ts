'use client';

import { useEffect, useState } from 'react';
import { envolventeSchema, type Envolvente } from '@escena/tipos';

/** Una envolvente de una hora pesa ~1 MB; nada más grande se descarga. */
const TAMANO_MAXIMO = 2 * 1024 * 1024;
const cache = new Map<string, Promise<Envolvente | null>>();

/**
 * Nivel de cada canal en el segundo `segundos`, interpolado entre muestras.
 * Con un solo canal, los dos medidores marcan lo mismo.
 */
export function nivelEn(e: Envolvente, segundos: number): [number, number] {
  const leer = (canal: readonly number[]) => {
    if (canal.length === 0 || !Number.isFinite(segundos)) return 0;
    const pos = Math.max(0, segundos * e.muestrasPorSegundo);
    const i = Math.floor(pos);
    if (i >= canal.length - 1) return canal[canal.length - 1] ?? 0;
    const k = pos - i;
    return canal[i]! * (1 - k) + canal[i + 1]! * k;
  };
  const izquierdo = leer(e.canales[0] ?? []);
  return [izquierdo, e.canales[1] ? leer(e.canales[1]) : izquierdo];
}

async function descargar(url: string): Promise<Envolvente | null> {
  try {
    const r = await fetch(url, { credentials: 'omit' });
    if (!r.ok) return null;
    const largo = Number(r.headers.get('content-length') ?? 0);
    if (largo > TAMANO_MAXIMO) return null;
    const texto = await r.text();
    if (texto.length > TAMANO_MAXIMO) return null;
    const datos = envolventeSchema.safeParse(JSON.parse(texto));
    return datos.success ? datos.data : null;
  } catch {
    // Sin envolvente, los medidores se quedan quietos: la música suena igual.
    return null;
  }
}

/** Envolvente de una canción (se descarga una vez por dirección). */
export function useEnvolvente(url: string | null | undefined) {
  const [lista, setLista] = useState<{
    url: string;
    envolvente: Envolvente | null;
  } | null>(null);
  useEffect(() => {
    if (!url) return;
    let vigente = true;
    let promesa = cache.get(url);
    if (!promesa) {
      promesa = descargar(url);
      cache.set(url, promesa);
    }
    promesa.then((envolvente) => {
      if (vigente) setLista({ url, envolvente });
    });
    return () => {
      vigente = false;
    };
  }, [url]);
  return lista && lista.url === url ? lista.envolvente : null;
}
