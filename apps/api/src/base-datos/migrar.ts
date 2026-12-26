// `pnpm migrar`: aplica las migraciones en la base de producción antes de publicar.
// Usa un usuario aparte, con permiso para crear tablas; el de la API no lo tiene.
import { existsSync } from 'node:fs';
import { direccionPostgresSchema } from '../config/entorno.js';
import { migrarBase } from './base-datos.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const url = process.env.URL_BASE_DATOS_MIGRACIONES;
if (!url || !direccionPostgresSchema.safeParse(url).success) {
  console.error(
    'Falta URL_BASE_DATOS_MIGRACIONES o no sirve: debe ser la conexión directa (sin "-pooler") y con sslmode=require.',
  );
  process.exitCode = 1;
} else {
  try {
    await migrarBase(url);
    console.log('Migraciones al día.');
  } catch (e) {
    // Sin el mensaje completo: podría traer la dirección de la base.
    const codigo = (e as { code?: string }).code ?? (e as Error).name;
    console.error(`No se pudieron aplicar las migraciones (${codigo}).`);
    process.exitCode = 1;
  }
}
