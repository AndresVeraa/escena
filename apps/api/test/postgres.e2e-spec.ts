import type { Almacen } from '../src/archivos/almacen.js';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { sql } from 'drizzle-orm';
import {
  abrirPostgres,
  migrarBase,
  type Conexion,
} from '../src/base-datos/base-datos.js';
import { esValorRepetido } from '../src/base-datos/base-datos.js';
import { artistas } from '../src/catalogo/tablas.js';
import { exportar } from '../src/copias/copia.js';
import { CasosService } from '../src/moderacion/casos.service.js';
import { sembrar } from '../src/semilla/semilla.js';

type DependenciasDeCasos =
  ConstructorParameters<typeof CasosService> extends [unknown, ...infer R]
    ? R
    : never;

/**
 * La conexión de producción (el cliente `pg` que se usa con Neon) contra un Postgres
 * de verdad que corre dentro de la prueba, sin cuentas ni internet.
 */
describe('Base de datos de producción', () => {
  const PUERTO = 54_329;
  const URL_BASE = `postgres://postgres:x@127.0.0.1:${PUERTO}/postgres?sslmode=disable`;
  let base: PGlite;
  let servidor: PGLiteSocketServer;
  let conexion: Conexion;

  beforeAll(async () => {
    base = await PGlite.create({ extensions: { pg_trgm, unaccent } });
    servidor = new PGLiteSocketServer({
      db: base,
      port: PUERTO,
      maxConnections: 4,
    });
    await servidor.start();
    await migrarBase(URL_BASE);
    conexion = abrirPostgres(URL_BASE, 1);
  });
  afterAll(async () => {
    await conexion.cerrar();
    await servidor.stop();
    await base.close();
  });

  it('las migraciones se aplican una sola vez y no borran datos', async () => {
    const almacen = {
      guardar: async () => {},
      firmar: async (c: string) => c,
    } as unknown as Almacen;
    await sembrar(conexion.db, almacen);
    await conexion.cerrar();
    await migrarBase(URL_BASE);
    conexion = abrirPostgres(URL_BASE, 1);
    const filas = await conexion.db.select().from(artistas);
    expect(filas).toHaveLength(6);
    const [fila] = filas;
    // Los tipos vuelven iguales que en la base local.
    expect(Array.isArray(fila!.generos)).toBe(true);
    expect(typeof fila!.colores).toBe('object');
  });

  it('el usuario de la API lee y escribe, pero no puede tocar las tablas', async () => {
    await conexion.cerrar();
    await base.exec('create role escena_api login');
    await migrarBase(URL_BASE);
    await base.exec('set role escena_api');
    try {
      await base.query('select * from usuarios');
      await base.query('delete from limites');
      for (const orden of [
        'drop table limites',
        'truncate limites',
        'alter table limites add column x text',
        'create table intrusa (x text)',
        'create role otra',
      ])
        await expect(base.query(orden), orden).rejects.toThrow(
          /permission denied|must be owner/,
        );
    } finally {
      await base.exec('reset role');
      conexion = abrirPostgres(URL_BASE, 1);
    }
  });

  it('el usuario de las copias solo lee, y no ve las sesiones', async () => {
    await conexion.cerrar();
    await base.exec('create role escena_copias login');
    await migrarBase(URL_BASE);
    await base.exec('set role escena_copias');
    try {
      let filas = 0;
      for await (const _ of exportar(base)) filas++;
      expect(filas).toBeGreaterThan(20);
      for (const orden of [
        'select * from sesiones',
        'select * from verificaciones',
        'delete from usuarios',
        "insert into limites values ('x', 1, now())",
      ])
        await expect(base.query(orden), orden).rejects.toThrow(
          /permission denied/,
        );
    } finally {
      await base.exec('reset role');
      conexion = abrirPostgres(URL_BASE, 1);
    }
  });

  it('la búsqueda y los valores repetidos funcionan igual', async () => {
    const r = (await conexion.db.execute(
      sql`select normalizar('Ñandú Cúcuta') as n`,
    )) as unknown as { rows: { n: string }[] };
    expect(r.rows[0]?.n).toBe('nandu cucuta');
    const repetido = await conexion.db
      .insert(artistas)
      .values(
        (await conexion.db.select().from(artistas).limit(1)).map(
          ({ id: _id, ...a }) => a,
        ),
      )
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(esValorRepetido(repetido, 'artistas_slug_unique')).toBe(true);
  });

  it('las tareas de moderación corren igual con el cliente de producción', async () => {
    const casos = new CasosService(
      conexion.db,
      ...([] as unknown as DependenciasDeCasos),
    );
    await expect(casos.levantarVencidas()).resolves.toBeNull();
    await expect(casos.borrarViejos()).resolves.toBeUndefined();
  });
});
