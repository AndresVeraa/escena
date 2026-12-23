// `pnpm semilla`: vuelve a poner los datos de ejemplo. Con la API apagada.
import { existsSync } from 'node:fs';
import { abrirBaseLocal } from '../base-datos/base-datos.js';
import { leerEntorno } from '../config/entorno.js';
import { PERSONAS_DE_EJEMPLO, correoDePrueba, sembrar } from './semilla.js';

if (existsSync('.env')) process.loadEnvFile('.env');
try {
  const { db, cerrar } = await abrirBaseLocal(leerEntorno());
  await sembrar(db);
  await cerrar();
  console.log(
    `Listo. Cuentas de prueba: ${PERSONAS_DE_EJEMPLO.map((p) => correoDePrueba(p.usuario)).join(', ')}.`,
  );
  console.log('La contraseña está en apps/api/src/semilla/semilla.ts.');
} catch (e) {
  console.error(e instanceof Error ? e.message : 'No se pudo sembrar la base.');
  process.exitCode = 1;
}
