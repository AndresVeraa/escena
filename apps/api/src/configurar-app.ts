import type { NestExpressApplication } from '@nestjs/platform-express';
import { json, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { origenesPermitidos } from './comun/acceso/guardia-origen.js';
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
  // Cuerpos pequeños: las rutas de las personas no necesitan más de 10 KB, y las del
  // estudio, 32 KB (biografía, lista de un set). El worker manda la lista de pedazos de un
  // set de tres horas; la suya exige además su secreto.
  app.use('/interno', json({ limit: '1mb' }));
  app.use('/estudio', json({ limit: '32kb' }));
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
  // Nada se guarda en cachés compartidas salvo que la ruta lo pida (perfil público).
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  // CORS cerrado: solo la web de Escena puede llamar a la API desde el navegador.
  // En desarrollo se pueden sumar equipos de la red local (ORIGENES_DESARROLLO); en producción, nunca.
  const origenes = origenesPermitidos(entorno);
  app.enableCors({
    origin: origenes.length === 1 ? entorno.WEB_ORIGIN : origenes,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    // El navegador puede mandar la cookie de sesión, solo desde esos orígenes.
    credentials: true,
  });
  app.enableShutdownHooks();
}
