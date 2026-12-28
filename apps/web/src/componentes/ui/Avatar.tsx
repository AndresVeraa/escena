import { unirClases } from './unir-clases';

const TAMANOS = {
  sm: 'size-10 text-cuerpo',
  md: 'size-12 text-h3',
  lg: 'size-20 text-h2',
} as const;

/** "Los del Malecón" → "LM"; "oyente-ana" → "OA". Sin artículos ni conectores. */
export function iniciales(nombre: string): string {
  const palabras = nombre.split(/[\s-]+/).filter(Boolean);
  const largas = palabras.filter((p) => !/^(de|del|la|las|los|el|y)$/i.test(p));
  const [a, b] = largas.length > 0 ? largas : palabras;
  const inicial = (p?: string) => (p ? [...p][0]! : '');
  // "Los del Malecón" se queda con una sola palabra larga: se suma la primera.
  const dos = b
    ? inicial(a) + inicial(b)
    : inicial(palabras[0]) + (a === palabras[0] ? '' : inicial(a));
  return dos.toUpperCase();
}

/** Avatar con las iniciales, mientras no haya foto de perfil. Decorativo: el nombre va al lado. */
export function Avatar({
  nombre,
  colores,
  fotoUrl,
  tamano = 'md',
  className,
}: {
  nombre: string;
  /** Foto real. La de muestra del estudio no cuenta: se ven las iniciales. */
  fotoUrl?: string;
  /** Los del artista. Sin ellos (oyentes), gris neutro. */
  colores?: { primario: string; secundario: string };
  tamano?: keyof typeof TAMANOS;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={unirClases(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold select-none',
        !colores && 'bg-texto/14',
        TAMANOS[tamano],
        className,
      )}
    >
      {colores && (
        // Como SVG: los colores van en atributos, que la CSP estricta permite.
        <svg viewBox="0 0 1 1" className="absolute inset-0 size-full">
          <rect width="1" height="1" fill={colores.primario} />
          <path d="M1 0v1H0z" fill={colores.secundario} opacity="0.75" />
          <rect width="1" height="1" className="fill-fondo" opacity="0.35" />
        </svg>
      )}
      <span className="relative">{iniciales(nombre)}</span>
      {fotoUrl && !fotoUrl.startsWith('/estudio/') && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fotoUrl}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </span>
  );
}
