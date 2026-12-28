import type { NextConfig } from 'next';
import {
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from 'next/constants';
import { API_URL } from './src/config/servidor';
import { validarEntornoPublico } from './src/config/validar-entorno-publico';

const esProduccion = process.env.NODE_ENV === 'production';

/**
 * SOLO DESARROLLO: direcciones de tu computador en la red local (ej. 192.168.1.50) desde
 * las que se puede abrir el servidor de desarrollo, para probar en el celular.
 * Solo se aceptan direcciones privadas; Next.js ignora esta opción fuera de `next dev`.
 */
const ipPrivada =
  /^(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/;
const hostsDesarrollo = (process.env.HOSTS_DESARROLLO ?? '')
  .split(',')
  .map((h) => h.trim())
  .filter((h) => {
    if (!h) return false;
    if (ipPrivada.test(h)) return true;
    console.warn(
      `HOSTS_DESARROLLO: se ignora "${h}" (solo direcciones privadas, sin http:// ni puerto).`,
    );
    return false;
  });

// La Content-Security-Policy (con nonce) la pone src/proxy.ts.
// Aquí van los demás encabezados de seguridad (docs/seguridad.md, sección 3).
// El micrófono es para grabar notas de voz en el estudio; el navegador pide permiso.
const encabezadosSeguridad = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()',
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
  // El botón de Next.js tapaba "Inicio" en la barra inferior.
  devIndicators: false,
  serverExternalPackages: ['@sentry/node'],
  allowedDevOrigins: esProduccion ? [] : hostsDesarrollo,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // La API queda en la misma dirección de la web: un solo puerto en desarrollo y ninguna
  // API abierta a internet en producción. Se fija al compilar.
  async rewrites() {
    // Las rutas /interno son solo del worker: desde el navegador no existen.
    return [
      {
        source: '/api/:ruta((?!interno(?:/|$)).*)',
        destination: `${API_URL}/:ruta*`,
      },
    ];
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
  if (
    !esTypegen &&
    (fase === PHASE_PRODUCTION_BUILD || fase === PHASE_PRODUCTION_SERVER)
  ) {
    validarEntornoPublico();
  }
  return nextConfig;
}
