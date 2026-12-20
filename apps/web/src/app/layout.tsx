import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import { fuenteAcento, fuenteDisplay, fuenteSans } from './fuentes';
import './globals.css';

export const metadata: Metadata = {
  title: 'Escena · Muy pronto',
  description:
    'La casa de la música independiente. Lanzamiento en Cúcuta y Norte de Santander.',
};

export const viewport: Viewport = {
  themeColor: '#0B0D10',
  colorScheme: 'dark',
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  // Cada página se genera en la visita: así Next.js puede poner el nonce de la CSP
  // en sus scripts (ver src/proxy.ts).
  await connection();

  return (
    <html
      lang="es-CO"
      className={`${fuenteDisplay.variable} ${fuenteSans.variable} ${fuenteAcento.variable} h-full`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
