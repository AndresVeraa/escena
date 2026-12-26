import { IconoLista, unirClases } from '@/componentes/ui';

/** Carátula hecha con las portadas de sus canciones: cuatro, si hay; si no, la primera. */
export function PortadaPlaylist({
  portadas,
  className = 'size-14 rounded-sm',
}: {
  portadas: string[];
  className?: string;
}) {
  const varias = portadas.length === 4;
  return (
    <span
      aria-hidden="true"
      className={unirClases(
        'grid shrink-0 place-items-stretch overflow-hidden bg-superficie',
        varias && 'grid-cols-2',
        className,
      )}
    >
      {portadas.length === 0 && (
        <IconoLista className="size-6 place-self-center text-texto-secundario" />
      )}
      {portadas.slice(0, varias ? 4 : 1).map((url) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt=""
          className="aspect-square size-full object-cover"
        />
      ))}
    </span>
  );
}
