import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { soloDesarrollo } from '../comun/solo-desarrollo.js';
import type { Entorno } from '../config/entorno.js';
import { tomarCandado } from './candado.js';

/** Lo que usan los módulos: Postgres con Drizzle, sin saber si es PGlite o Neon. */
export type BaseDatos = PgDatabase<PgQueryResultHKT, Record<string, never>>;

export const BASE_DATOS = Symbol('BASE_DATOS');
export const CONEXION = Symbol('CONEXION');

export type Conexion = { db: BaseDatos; cerrar: () => Promise<void> };

/** Igual desde src/ y desde dist/: las dos carpetas están al mismo nivel. */
const MIGRACIONES = resolve(import.meta.dirname, '../../migraciones');

/** Valor de CARPETA_DATOS para no guardar nada en el disco (pruebas). */
export const EN_MEMORIA = 'memoria';

/** Abre la base local (PGlite) y aplica las migraciones que falten. */
export function abrirBaseLocal(entorno: Entorno): Promise<Conexion> {
  return soloDesarrollo(entorno, 'La base de datos', async () => {
    let soltar = () => {};
    let carpeta: string | undefined;
    if (entorno.CARPETA_DATOS !== EN_MEMORIA) {
      mkdirSync(entorno.CARPETA_DATOS, { recursive: true });
      soltar = await tomarCandado(join(entorno.CARPETA_DATOS, 'base.candado'));
      carpeta = join(entorno.CARPETA_DATOS, 'base');
    }
    try {
      const cliente = await PGlite.create(carpeta);
      const db = drizzle({ client: cliente });
      await migrate(db, { migrationsFolder: MIGRACIONES });
      return {
        db: db as unknown as BaseDatos,
        cerrar: async () => {
          if (!cliente.closed) await cliente.close();
          soltar();
        },
      };
    } catch (e) {
      soltar();
      throw e;
    }
  });
}

/** Código de Postgres cuando se repite un valor único. */
export function esValorRepetido(error: unknown, restriccion: string): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    const pg = e as Error & { code?: string; constraint?: string };
    if (pg.code === '23505') return pg.constraint === restriccion;
  }
  return false;
}
