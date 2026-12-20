import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from 'next/constants';
import { validarEntornoPublico } from './src/config/validar-entorno-publico';

const esProduccion = process.env.NODE_ENV === 'production';


// La Content-Security-Policy (con nonce) la pone src/proxy.ts.
// Aquí van los demás encabezados de seguridad (docs/seguridad.md, sección 3).
const encabezadosSeguridad = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
  ...(esProduccion
    ? [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains',
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return [{ source: '/:ruta*', headers: encabezadosSeguridad }];
  },
};

// Al compilar o arrancar para producción, se detiene si falta la configuración pública
// (por ejemplo, con el correo de contacto todavía como marcador).
export default function configuracion(fase: string): NextConfig {
  // `next typegen` (revisión de tipos) usa la misma fase que la compilación, pero no publica nada.
  const esTypegen = process.argv.includes('typegen');
  if (!esTypegen && (fase === PHASE_PRODUCTION_BUILD || fase === PHASE_PRODUCTION_SERVER)) {
    validarEntornoPublico();
  }
  return nextConfig;
}
