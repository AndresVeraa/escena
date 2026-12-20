import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Calibrador } from './Calibrador';

// Herramienta interna para alinear las capas de un tema. Solo existe en desarrollo.
const esProduccion = process.env.NODE_ENV === 'production';

export const metadata: Metadata = esProduccion
  ? {}
  : { title: 'Calibrar tocadiscos', robots: { index: false, follow: false } };

export default function PaginaCalibrar() {
  if (esProduccion) notFound();
  return <Calibrador />;
}
