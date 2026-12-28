import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Entorno } from './entorno.js';

export const SECRETO = Symbol('SECRETO');

/** El secreto de las sesiones: el del entorno o, solo en desarrollo, uno generado. */
export function obtenerSecreto(entorno: Entorno): string {
  if (entorno.SECRETO_SESIONES) return entorno.SECRETO_SESIONES;
  // leerEntorno ya lo impide; se repite aquí por si alguien cambia aquella regla.
  if (entorno.NODE_ENV === 'production')
    throw new Error('Falta SECRETO_SESIONES.');
  const nuevo = randomBytes(32).toString('base64url');
  if (entorno.CARPETA_DATOS === 'memoria') return nuevo;
  const archivo = join(entorno.CARPETA_DATOS, 'secreto-desarrollo');
  if (existsSync(archivo)) return readFileSync(archivo, 'utf8').trim();
  mkdirSync(entorno.CARPETA_DATOS, { recursive: true });
  writeFileSync(archivo, nuevo, { mode: 0o600 });
  return nuevo;
}

/** Con el que el worker se identifica ante la API. En desarrollo sale del secreto local. */
export const secretoDelWorker = (entorno: Entorno, secreto: string): string =>
  entorno.SECRETO_WORKER ?? huella(secreto, 'worker', 'local');

/** Huella con clave: sin el secreto no se puede adivinar probando correos o IP. */
export const huella = (secreto: string, uso: string, valor: string): string =>
  createHmac('sha256', secreto).update(`${uso}:${valor}`).digest('base64url');
