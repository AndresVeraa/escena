import { NOMBRES_PLATAFORMAS, type ArtistaPublico } from '@escena/tipos';
import { IconoPlataforma, unirClases } from '@/componentes/ui';

/**
 * Enlaces a las plataformas del artista, en blanco monocromo.
 * Los enlaces ya vienen validados (solo https); se abren aparte, sin pasar datos de Escena.
 */
export function EnlacesPlataformas({
  enlaces,
  conNombre = false,
  className,
}: {
  enlaces: ArtistaPublico['enlaces'];
  conNombre?: boolean;
  className?: string;
}) {
  if (enlaces.length === 0) return null;
  return (
    <ul className={unirClases('flex flex-wrap gap-2', className)}>
      {enlaces.map(({ plataforma, url }) => {
        const nombre = NOMBRES_PLATAFORMAS[plataforma];
        return (
          <li key={plataforma}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={
                conNombre ? undefined : `${nombre} (se abre en otra pestaña)`
              }
              className={unirClases(
                'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-superficie text-texto transition-colors duration-200 hover:bg-texto/14',
                conNombre && 'px-4',
              )}
            >
              <IconoPlataforma plataforma={plataforma} className="size-5" />
              {conNombre && (
                <span>
                  {nombre}
                  <span className="sr-only"> (se abre en otra pestaña)</span>
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
