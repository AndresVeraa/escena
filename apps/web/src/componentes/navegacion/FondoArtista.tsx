'use client';

/**
 * La página toma los colores del artista, que se apagan hacia abajo. Siempre con velo del
 * 55 %, porque hay texto encima. Los colores (ya validados como #RRGGBB) se escriben por
 * CSSOM: la CSP estricta no deja estilos en línea.
 */
export function FondoArtista({
  colores,
}: {
  colores?: { primario: string; secundario: string };
}) {
  return (
    <div
      ref={(el) => {
        if (!el) return;
        if (colores) {
          el.style.setProperty('--artista-primario', colores.primario);
          el.style.setProperty('--artista-secundario', colores.secundario);
        }
      }}
      aria-hidden="true"
      className="degradado-artista pointer-events-none absolute inset-x-0 top-0 -z-10 h-[110vh] max-h-full mask-b-from-20% mask-b-to-100%"
    >
      <div className="absolute inset-0 bg-fondo/55" />
    </div>
  );
}
