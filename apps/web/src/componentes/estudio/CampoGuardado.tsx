'use client';

import { useState } from 'react';
import { AreaTexto, Campo } from '@/componentes/ui';

/**
 * Campo que se guarda solo al salir de él. Mientras no se toque, sigue al servidor (por
 * ejemplo, cuando el análisis del audio llena el título).
 */
export function CampoGuardado({
  valor,
  alGuardar,
  lineas,
  linea,
  ...resto
}: {
  etiqueta: string;
  ayuda?: string;
  valor: string;
  maxLength: number;
  /** Con varias líneas es un área de texto. */
  lineas?: number;
  /** Solo para los de una línea. */
  linea?: { inputMode?: 'numeric' | 'text'; type?: 'text' | 'date' | 'url' };
  /** Guarda y devuelve el error, o null si quedó. */
  alGuardar: (texto: string) => Promise<string | null>;
}) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();

  async function salir() {
    if (borrador === null) return;
    if (borrador.trim() === valor) {
      setBorrador(null);
      setError(undefined);
      return;
    }
    const e = await alGuardar(borrador);
    setError(e ?? undefined);
    if (!e) setBorrador(null);
  }
  const comunes = {
    ...resto,
    value: borrador ?? valor,
    error,
    onChange: (e: { target: { value: string } }) => setBorrador(e.target.value),
    onBlur: () => void salir(),
  };
  if (lineas) return <AreaTexto {...comunes} rows={lineas} />;
  return <Campo autoComplete="off" {...linea} {...comunes} />;
}
