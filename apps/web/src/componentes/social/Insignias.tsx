import { IconoEstrella } from '@/componentes/ui';

/** "Fundador". Compacta: solo la estrella, con el texto para lectores de pantalla. */
export function InsigniaFundador({ compacta = false }: { compacta?: boolean }) {
  if (compacta)
    return (
      <span className="inline-flex shrink-0 text-accion">
        <IconoEstrella className="size-4" />
        <span className="sr-only">Fundador</span>
      </span>
    );
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accion px-2.5 py-0.5 text-leyenda font-semibold text-sobre-accion">
      <IconoEstrella className="size-3.5" />
      Fundador
    </span>
  );
}

export const InsigniaArtista = () => (
  <span className="shrink-0 rounded-full bg-accion px-2.5 py-0.5 text-leyenda font-semibold text-sobre-accion">
    Artista
  </span>
);

export const InsigniaGratis = () => (
  <span className="rounded-full bg-marca-celeste px-2.5 py-0.5 text-leyenda font-semibold text-sobre-accion">
    Gratis durante el lanzamiento
  </span>
);
