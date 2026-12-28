import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: { default: 'Moderación', template: '%s · Moderación de Escena' },
  robots: { index: false, follow: false },
};

export default function Raiz({ children }: { children: ReactNode }) {
  return children;
}
