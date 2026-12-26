import type { Metadata } from 'next';
import { MuyPronto } from '@/componentes/muy-pronto/MuyPronto';

export const metadata: Metadata = { title: 'Muy pronto' };

export default function PaginaMuyPronto() {
  return <MuyPronto />;
}
