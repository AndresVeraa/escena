'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { EstadoDeMedio, PropositoMedio } from '@escena/tipos';
import { Boton, IconoCargar } from '@/componentes/ui';
import {
  ErrorSubida,
  EXTENSIONES_AUDIO,
  EXTENSIONES_IMAGEN,
  subirYEsperar,
} from '@/lib/subida';

export const aceptar = (p: PropositoMedio) =>
  (p === 'imagen' ? EXTENSIONES_IMAGEN : EXTENSIONES_AUDIO)
    .map((e) => `.${e}`)
    .join(',');

/** Sube un archivo suelto (foto, nota de voz) y dice cómo va. */
export function useSubirArchivo(proposito: PropositoMedio) {
  const control = useRef<AbortController | null>(null);
  const [avance, setAvance] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => control.current?.abort(), []);

  async function subir(archivo: File): Promise<EstadoDeMedio | null> {
    control.current?.abort();
    const este = new AbortController();
    control.current = este;
    setError(null);
    setAvance(0);
    try {
      const medio = await subirYEsperar(archivo, proposito, este.signal, (n) =>
        setAvance(archivo.size > 0 ? n / archivo.size : 0),
      );
      setAvance(null);
      return medio;
    } catch (e) {
      if (este.signal.aborted) return null;
      setAvance(null);
      setError(
        e instanceof ErrorSubida
          ? e.message
          : 'No pudimos subir el archivo. Inténtalo de nuevo.',
      );
      return null;
    }
  }
  return { subir, avance, error, ocupado: avance !== null };
}

export const textoAvance = (avance: number) =>
  avance < 1 ? `Subiendo… ${Math.floor(avance * 100)} %` : 'Preparando…';

/** Botón que abre el selector de archivos y sube el elegido. */
export function BotonSubir({
  proposito,
  children,
  alListo,
  icono = <IconoCargar />,
}: {
  proposito: PropositoMedio;
  children: ReactNode;
  alListo: (medio: EstadoDeMedio) => void;
  icono?: ReactNode;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const { subir, avance, error, ocupado } = useSubirArchivo(proposito);
  return (
    <div className="flex flex-col items-start gap-2">
      <input
        ref={campo}
        type="file"
        accept={aceptar(proposito)}
        hidden
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          e.target.value = '';
          if (archivo) void subir(archivo).then((m) => m && alListo(m));
        }}
      />
      <Boton
        variante="secundario"
        icono={icono}
        aria-disabled={ocupado}
        onClick={() => campo.current?.click()}
      >
        <span role="status">
          {avance !== null ? textoAvance(avance) : children}
        </span>
      </Boton>
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
    </div>
  );
}
