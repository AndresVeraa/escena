import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import type { Entorno } from './config/entorno.js';

/**
 * Configuración de seguridad de la app. La usan main.ts y las pruebas,
 * para que las pruebas revisen exactamente lo mismo que corre en producción.
 * La app debe crearse con { bodyParser: false }.
 */
export function configurarApp(
  app: NestExpressApplication,
  entorno: Entorno,
): void {
  // Cuerpos pequeños: ninguna ruta de hoy necesita más de 10 KB.
  app.useBodyParser('json', { limit: '10kb' });
  // Solo se confía en X-Forwarded-For si hay un proxy conocido delante (Railway).
  app.set('trust proxy', entorno.TRUST_PROXY);

  // Encabezados de seguridad. La API solo responde JSON: no carga nada ni se puede meter en un iframe.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      frameguard: { action: 'deny' },
    }),
  );
  // CORS cerrado: solo la web de Escena puede llamar a la API desde el navegador.
  // En desarrollo se pueden sumar equipos de la red local (ORIGENES_DESARROLLO); en producción, nunca.
  const origenes = [entorno.WEB_ORIGIN, ...entorno.ORIGENES_DESARROLLO];
  app.enableCors({
    origin: origenes.length === 1 ? entorno.WEB_ORIGIN : origenes,
    methods: ['GET', 'POST'],
  });
  app.enableShutdownHooks();
}
