import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Calibrador } from './Calibrador';
import { CalibradorCasete } from './CalibradorCasete';

// Herramienta interna para alinear las capas de un tema. Solo existe en desarrollo.
const esProduccion = process.env.NODE_ENV === 'production';

export const metadata: Metadata = esProduccion
  ? {}
  : { title: 'Calibrar temas', robots: { index: false, follow: false } };

export default async function PaginaCalibrar({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string | string[] }>;
}) {
  if (esProduccion) notFound();
  const casete = (await searchParams).tema === 'casete';
  const clase = (activo: boolean) =>
    `inline-flex h-11 items-center rounded-full border px-4 ${activo ? 'border-accion text-accion' : 'border-borde'}`;
  return (
    <>
      <nav aria-label="Tema" className="mx-auto flex max-w-7xl gap-2 px-4 pt-4">
        <Link
          href="/diseno/calibrar"
          aria-current={casete ? undefined : 'page'}
          className={clase(!casete)}
        >
          Tocadiscos
        </Link>
        <Link
          href="/diseno/calibrar?tema=casete"
          aria-current={casete ? 'page' : undefined}
          className={clase(casete)}
        >
          Casete
        </Link>
      </nav>
      {casete ? <CalibradorCasete /> : <Calibrador />}
    </>
  );
}
