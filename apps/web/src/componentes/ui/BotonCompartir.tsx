'use client';

import { useEffect, useState } from 'react';
import { Boton } from './Boton';
import { IconoCompartir } from './iconos';

type PropsBotonCompartir = {
  /** Ruta del sitio que se comparte, por ejemplo "/artista-de-ejemplo". */
  ruta: string;
  titulo: string;
  texto?: string;
  variante?: 'principal' | 'secundario' | 'suave';
  className?: string;
};

/**
 * Comparte con el menú del sistema (celulares) o, si no existe, copia el enlace.
 * El resultado se anuncia en pantalla y al lector de pantalla.
 */
export function BotonCompartir({
  ruta,
  titulo,
  texto,
  variante = 'secundario',
  className,
}: PropsBotonCompartir) {
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const temporizador = setTimeout(() => setAviso(null), 3000);
    return () => clearTimeout(temporizador);
  }, [aviso]);

  async function compartir() {
    const url = new URL(ruta, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo, text: texto, url });
        return;
      } catch (e) {
        // La persona cerró el menú: no es un error.
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setAviso('Enlace copiado');
    } catch {
      setAviso('No pudimos copiar el enlace');
    }
  }

  return (
    <span className="relative inline-flex">
      <Boton
        variante={variante}
        icono={<IconoCompartir />}
        onClick={compartir}
        className={className}
      >
        Compartir
      </Boton>
      <span
        role="status"
        className="pointer-events-none absolute top-full left-1/2 mt-2 -translate-x-1/2 whitespace-nowrap rounded-sm bg-texto px-3 py-1 text-cuerpo text-fondo empty:hidden"
      >
        {aviso}
      </span>
    </span>
  );
}
