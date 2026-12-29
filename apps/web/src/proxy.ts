import { NextResponse, type NextRequest } from 'next/server';
import { EN_PRUEBA, ORIGEN_ARCHIVOS } from './config/servidor';

/**
 * Content-Security-Policy estricta con nonce (docs/seguridad.md, sección 3).
 * En cada visita se genera un nonce aleatorio: solo los scripts que lo llevan
 * (los de Next.js) pueden ejecutarse. Por eso las páginas se generan en cada visita.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const esDesarrollo = process.env.NODE_ENV === 'development';

  const politica = [
    "default-src 'self'",
    // En desarrollo, React necesita eval para mostrar errores legibles.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${esDesarrollo ? " 'unsafe-eval'" : ''}`,
    // En desarrollo, el panel de errores de Next.js usa estilos en línea.
    esDesarrollo
      ? "style-src 'self' 'unsafe-inline'"
      : `style-src 'self' 'nonce-${nonce}'`,
    `img-src 'self' data: blob: ${ORIGEN_ARCHIVOS}`,
    // blob: el audio que baja de calidad solo (hls.js) y la nota de voz recién grabada.
    `media-src 'self' blob: ${ORIGEN_ARCHIVOS}`,
    "font-src 'self'",
    // Las subidas del estudio, el audio por partes y el volumen para los medidores.
    `connect-src 'self' ${ORIGEN_ARCHIVOS}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    ...(esDesarrollo ? [] : ['upgrade-insecure-requests']),
  ].join('; ');

  const encabezadosPeticion = new Headers(request.headers);
  encabezadosPeticion.set('x-nonce', nonce);
  encabezadosPeticion.set('Content-Security-Policy', politica);

  const respuesta = NextResponse.next({
    request: { headers: encabezadosPeticion },
  });
  respuesta.headers.set('Content-Security-Policy', politica);
  // Sin robots.txt: si les prohibiera entrar, los buscadores no leerían este aviso.
  if (EN_PRUEBA) respuesta.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return respuesta;
}

export const config = {
  matcher: [
    {
      // La API (pone la suya), los archivos estáticos y las precargas no la necesitan.
      source: '/((?!api/|_next/static|_next/image|icon.svg).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
