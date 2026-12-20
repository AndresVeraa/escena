import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { leerEntorno } from './config/entorno.js';

async function arrancar() {
  // En desarrollo, las variables salen de apps/api/.env. En Railway las pone la plataforma.
  if (existsSync('.env')) process.loadEnvFile('.env');
  const entorno = leerEntorno();
  const app = await NestFactory.create(AppModule);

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
  app.enableCors({ origin: entorno.WEB_ORIGIN, credentials: true });
  app.enableShutdownHooks();

  await app.listen(entorno.PORT);
}
await arrancar();
