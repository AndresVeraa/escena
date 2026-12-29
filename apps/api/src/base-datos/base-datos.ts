import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePostgres } from 'drizzle-orm/node-postgres';
import { migrate as migrarPostgres } from 'drizzle-orm/node-postgres/migrator';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import pg from 'pg';
import { soloDesarrollo } from '../comun/solo-desarrollo.js';
import type { Entorno } from '../config/entorno.js';
import { tomarCandado } from './candado.js';

/** Lo que usan los módulos: Postgres con Drizzle, sin saber si es PGlite o Neon. */
export type BaseDatos = PgDatabase<PgQueryResultHKT, Record<string, never>>;

export const BASE_DATOS = Symbol('BASE_DATOS');
export const CONEXION = Symbol('CONEXION');

export type Conexion = { db: BaseDatos; cerrar: () => Promise<void> };

/** Igual desde src/ y desde dist/: las dos carpetas están al mismo nivel. */
export const MIGRACIONES = resolve(import.meta.dirname, '../../migraciones');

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
      const cliente = await PGlite.create({
        dataDir: carpeta,
        extensions: { pg_trgm, unaccent },
      });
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

/**
 * Postgres de verdad (Neon). No aplica migraciones: el usuario con el que corre la API
 * no puede crear ni borrar tablas. Se aplican antes, con `migrarBase`.
 */
export function abrirPostgres(url: string, maximo = 10): Conexion {
  const grupo = new pg.Pool({
    connectionString: url,
    max: maximo,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    // Ninguna consulta de Escena debería tardar tanto: así una mala no tumba la base.
    statement_timeout: 15_000,
  });
  // Neon cierra conexiones quietas: sin esto, ese aviso apagaría la API.
  grupo.on('error', () => undefined);
  return {
    db: drizzlePostgres({ client: grupo }) as unknown as BaseDatos,
    cerrar: () => grupo.end(),
  };
}

/** Una sola conexión, para un programa que hace una cosa y termina. */
export async function conPostgres<T>(
  url: string,
  hacer: (cliente: pg.Client) => Promise<T>,
): Promise<T> {
  const cliente = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 30_000,
  });
  cliente.on('error', () => undefined);
  await cliente.connect();
  try {
    return await hacer(cliente);
  } finally {
    await cliente.end();
  }
}

/** Aplica las migraciones de una carpeta. */
export const migrarCarpeta = (cliente: pg.Client, carpeta: string) =>
  migrarPostgres(drizzlePostgres({ client: cliente }), {
    migrationsFolder: carpeta,
  });

/** Un Postgres vacío en la memoria, para probar que una copia sirve. */
export async function abrirPgliteVacia() {
  const cliente = await PGlite.create({ extensions: { pg_trgm, unaccent } });
  return {
    cliente,
    migrar: (carpeta: string) =>
      migrate(drizzle({ client: cliente }), { migrationsFolder: carpeta }),
  };
}

/** Un número cualquiera, siempre el mismo: identifica el candado de las migraciones. */
const CANDADO_MIGRACIONES = 731_204_118;

/**
 * El usuario con el que corre la API, si ya existe: lee y escribe, pero no crea, cambia,
 * vacía ni borra tablas. Se repite en cada migración para que alcance las tablas nuevas.
 */
const PERMISOS = `do $$ begin
  if exists (select from pg_roles where rolname = 'escena_api') then
    grant usage on schema public to escena_api;
    grant select, insert, update, delete on all tables in schema public to escena_api;
    -- El registro de moderación solo crece (además, un disparador lo impide).
    revoke update, delete on acciones_moderacion from escena_api;
    grant usage on all sequences in schema public to escena_api;
  end if;
  -- El de las copias de seguridad solo lee, y ni siquiera las sesiones abiertas.
  if exists (select from pg_roles where rolname = 'escena_copias') then
    grant usage on schema public, drizzle to escena_copias;
    grant select on all tables in schema public, drizzle to escena_copias;
    revoke select on sesiones, verificaciones, limites from escena_copias;
  end if;
end $$`;

/** Aplica las migraciones que falten, una sola instancia a la vez. */
export async function migrarBase(url: string): Promise<void> {
  // Al desconectarse, Postgres suelta el candado.
  await conPostgres(url, async (cliente) => {
    await cliente.query('select pg_advisory_lock($1)', [CANDADO_MIGRACIONES]);
    await migrarCarpeta(cliente, MIGRACIONES);
    await cliente.query(PERMISOS);
  });
}

/** La base que corresponde: Postgres si está configurada; si no, la local. */
export async function abrirBase(entorno: Entorno): Promise<Conexion> {
  return entorno.URL_BASE_DATOS
    ? abrirPostgres(entorno.URL_BASE_DATOS)
    : abrirBaseLocal(entorno);
}

/** Código de Postgres cuando se repite un valor único. */
export function esValorRepetido(error: unknown, restriccion: string): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    const pg = e as Error & { code?: string; constraint?: string };
    if (pg.code === '23505') return pg.constraint === restriccion;
  }
  return false;
}
