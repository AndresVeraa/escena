import Link from 'next/link';
import { CLASE_PESTANA } from './partes';

export function PestanasBeats({ actual }: { actual: 'catalogo' | 'mios' }) {
  return (
    <nav aria-label="Beats" className="flex gap-6 border-b border-borde">
      {(
        [
          ['catalogo', '/estudio/beats', 'Catálogo'],
          ['mios', '/estudio/beats/mios', 'Mis beats'],
        ] as const
      ).map(([id, href, texto]) => (
        <Link
          key={id}
          href={href}
          aria-current={id === actual ? 'page' : undefined}
          className={CLASE_PESTANA}
        >
          {texto}
        </Link>
      ))}
    </nav>
  );
}
