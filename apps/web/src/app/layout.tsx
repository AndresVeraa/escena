import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import { BarraReproductor } from '@/componentes/reproductor/BarraReproductor';
import { ReproductorExpandido } from '@/componentes/reproductor/ReproductorExpandido';
import { ReproductorProvider } from '@/componentes/reproductor/ReproductorProvider';
import { fuenteAcento, fuenteDisplay, fuenteSans } from './fuentes';
import { SesionProvider } from '@/lib/sesion';
import { leerSesion } from '@/lib/servidor';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Escena', template: '%s · Escena' },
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
      <body className="min-h-full flex flex-col">
        {/* Un solo reproductor para toda la web: la música sigue al cambiar de página. */}
        <SesionProvider inicial={await leerSesion()}>
          <ReproductorProvider>
            {children}
            <BarraReproductor />
            <ReproductorExpandido />
          </ReproductorProvider>
        </SesionProvider>
      </body>
    </html>
  );
}
