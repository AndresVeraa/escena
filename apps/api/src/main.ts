import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { ENTORNO, type Entorno } from './config/entorno.js';
import { REPORTE_ERRORES, type ReporteErrores } from './errores/reporte.js';
import { configurarApp } from './configurar-app.js';

async function arrancar() {
  // En desarrollo, las variables salen de apps/api/.env. En Railway las pone la plataforma.
  if (existsSync('.env')) process.loadEnvFile('.env');

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  const entorno = app.get<Entorno>(ENTORNO);
  configurarApp(app, entorno);
  // Un error que nadie atrapó: se avisa sin datos personales y Railway reinicia la API.
  // Sin esto, Node escribiría el mensaje completo en el registro.
  const reporte = app.get<ReporteErrores>(REPORTE_ERRORES);
  process.on('uncaughtException', (error) => {
    process.exitCode = 1;
    reporte.capturar(error, { metodo: 'TAREA', ruta: 'proceso' });
    setTimeout(() => process.exit(1), 2000); // Tiempo para que salga el aviso.
  });
  await app.listen(entorno.PORT);
}
await arrancar();
