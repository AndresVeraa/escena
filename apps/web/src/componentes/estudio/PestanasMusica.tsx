import Link from 'next/link';
import { CLASE_PESTANA } from './partes';

export function PestanasMusica({
  actual,
  pendientes,
  esDj,
}: {
  actual: 'lanzamientos' | 'creditos' | 'sets';
  pendientes: number;
  esDj: boolean;
}) {
  const pestanas = [
    { id: 'lanzamientos', href: '/estudio/musica', texto: 'Lanzamientos' },
    ...(esDj
      ? [{ id: 'sets', href: '/estudio/musica/sets', texto: 'Sets' }]
      : []),
    {
      id: 'creditos',
      href: '/estudio/musica/creditos',
      texto: `Créditos${pendientes > 0 ? ` (${pendientes} por confirmar)` : ''}`,
    },
  ];
  return (
    <nav
      aria-label="Mi música"
      className="carrusel flex gap-6 overflow-x-auto border-b border-borde"
    >
      {pestanas.map((p) => (
        <Link
          key={p.id}
          href={p.href}
          aria-current={p.id === actual ? 'page' : undefined}
          className={CLASE_PESTANA}
        >
          {p.texto}
        </Link>
      ))}
    </nav>
  );
}
