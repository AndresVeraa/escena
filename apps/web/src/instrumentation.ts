import type { Instrumentation } from 'next';

/**
 * Error sin su mensaje, que puede traer datos de una persona: queda el tipo, el código
 * con el que Next.js lo identifica y las líneas de código donde pasó.
 */
export function sinDatosPersonales(error: unknown): Error {
  const original = error instanceof Error ? error : new Error();
  const digest = (original as Error & { digest?: string }).digest;
  const limpio = new Error(
    [original.name, digest].filter(Boolean).join(' · ').slice(0, 100),
  );
  limpio.name = original.name;
  const pila = (original.stack ?? '')
    .split('\n')
    .filter((l) => /^\s+at .+:\d+:\d+\)?$/.test(l));
  limpio.stack = [`${limpio.name}: ${limpio.message}`, ...pila].join('\n');
  return limpio;
}

let sentry: Promise<typeof import('@sentry/node')> | undefined;

/**
 * Errores al armar una página en el servidor. Van al registro y, si hay SENTRY_DSN, a
 * Sentry: solo el tipo de error y la ruta sin llenar ("/[artista]"), nunca la dirección
 * visitada, los encabezados ni la cookie.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  peticion,
  { routePath },
) => {
  const limpio = sinDatosPersonales(error);
  console.error(`${peticion.method} ${routePath} · ${limpio.stack}`);
  const dsn = process.env.SENTRY_DSN;
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !dsn) return;
  sentry ??= import('@sentry/node').then((s) => {
    s.init({
      dsn,
      environment: process.env.NODE_ENV,
      defaultIntegrations: false,
      serverName: 'escena-web',
    });
    return s;
  });
  (await sentry).captureException(limpio, {
    tags: { metodo: peticion.method, ruta: routePath },
  });
};
