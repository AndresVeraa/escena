import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { ENTORNO, type Entorno } from './config/entorno.js';
import { configurarApp } from './configurar-app.js';

async function arrancar() {
  // En desarrollo, las variables salen de apps/api/.env. En Railway las pone la plataforma.
  if (existsSync('.env')) process.loadEnvFile('.env');

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  const entorno = app.get<Entorno>(ENTORNO);
  configurarApp(app, entorno);
  await app.listen(entorno.PORT);
}
await arrancar();
