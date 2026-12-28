'use client';

import { useEffect, useRef, useState } from 'react';
import { Boton, IconoOjo, IconoOjoCerrado } from '@/componentes/ui';

/**
 * Una imagen reportada. No se carga hasta pedirla, se dibuja en un lienzo (no hay dirección
 * ni archivo que guardar) y no queda en la memoria del navegador al ocultarla. La API anota
 * quién la vio.
 */
export function ImagenProtegida({
  url,
  numero,
}: {
  url: string;
  numero: number;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [estado, setEstado] = useState<'oculta' | 'cargando' | 'visible'>(
    'oculta',
  );
  const [error, setError] = useState(false);

  // Si se cambia de pestaña o de programa, se vuelve a tapar.
  useEffect(() => {
    if (estado !== 'visible') return;
    const tapar = () => document.hidden && setEstado('oculta');
    document.addEventListener('visibilitychange', tapar);
    return () => document.removeEventListener('visibilitychange', tapar);
  }, [estado]);

  async function mostrar() {
    setError(false);
    setEstado('cargando');
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) throw new Error();
      const imagen = await createImageBitmap(await r.blob());
      const c = lienzo.current;
      if (!c) return;
      c.width = imagen.width;
      c.height = imagen.height;
      c.getContext('2d')?.drawImage(imagen, 0, 0);
      imagen.close();
      setEstado('visible');
    } catch {
      setError(true);
      setEstado('oculta');
    }
  }

  function ocultar() {
    const c = lienzo.current;
    if (c) c.width = c.height = 0;
    setEstado('oculta');
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-borde bg-campo p-4 print:hidden">
      <p>
        <strong className="font-semibold">Imagen {numero}</strong>
        <span className="block text-texto-secundario">
          Al abrirla queda anotado que la viste. Está prohibido guardarla o
          fotografiarla.
        </span>
      </p>
      <canvas
        ref={lienzo}
        width={0}
        height={0}
        role="img"
        aria-label={`Imagen ${numero} de lo reportado`}
        hidden={estado !== 'visible'}
        onContextMenu={(e) => e.preventDefault()}
        className="max-h-[70vh] max-w-full self-start rounded-sm select-none"
      />
      {error && (
        <p role="alert" className="text-error">
          No pudimos abrirla. Puede que el archivo ya no exista.
        </p>
      )}
      <Boton
        variante="secundario"
        className="self-start"
        icono={estado === 'visible' ? <IconoOjoCerrado /> : <IconoOjo />}
        aria-disabled={estado === 'cargando'}
        onClick={() => (estado === 'visible' ? ocultar() : void mostrar())}
      >
        {estado === 'visible'
          ? 'Ocultar imagen'
          : estado === 'cargando'
            ? 'Abriendo…'
            : 'Ver imagen'}
      </Boton>
    </div>
  );
}
