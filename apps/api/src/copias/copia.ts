import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { MIGRACIONES } from '../base-datos/base-datos.js';

/** Lo que tienen en común `pg` y PGlite. */
export type Consultas = {
  query(sql: string, valores?: unknown[]): Promise<{ rows: unknown[] }>;
};

/**
 * No van en la copia: sesiones abiertas, enlaces a medio usar y contadores de intentos.
 * Al restaurar, todas las personas vuelven a entrar.
 */
const SIN_COPIAR = ['sesiones', 'verificaciones', 'limites'];
const FILAS = 500;

const cabeceraSchema = z.object({
  copia: z.literal(1),
  fecha: z.iso.datetime(),
  /** Cuántas migraciones tenía la base: la copia se restaura con esas mismas tablas. */
  migraciones: z.number().int().positive(),
});
const tablaSchema = z.object({ tabla: z.string().regex(/^[a-z_]+$/) });
const finSchema = z.object({ fin: z.record(z.string(), z.number().int()) });
export type Conteos = Record<string, number>;

const filas = async <T>(c: Consultas, sql: string, valores?: unknown[]) =>
  (await c.query(sql, valores)).rows as T[];
/** Los nombres vienen de la propia base, pero igual se escriben entre comillas. */
const id = (nombre: string) => `"${nombre.replaceAll('"', '""')}"`;

const tablas = async (c: Consultas): Promise<string[]> =>
  (
    await filas<{ n: string }>(
      c,
      `select tablename as n from pg_tables where schemaname = 'public' order by 1`,
    )
  ).map((t) => t.n);

/**
 * La base entera, una línea por fila. Todo se lee en una sola transacción: es una foto de
 * un momento, aunque alguien esté usando Escena.
 */
export async function* exportar(
  c: Consultas,
  fecha = new Date(),
): AsyncGenerator<string> {
  await c.query('begin isolation level repeatable read read only');
  try {
    const [m] = await filas<{ n: number }>(
      c,
      'select count(*)::int as n from drizzle.__drizzle_migrations',
    );
    yield JSON.stringify({
      copia: 1,
      fecha: fecha.toISOString(),
      migraciones: m!.n,
    } satisfies z.infer<typeof cabeceraSchema>);
    const fin: Conteos = {};
    for (const tabla of await tablas(c)) {
      if (SIN_COPIAR.includes(tabla)) continue;
      yield JSON.stringify({ tabla });
      fin[tabla] = 0;
      // De a pocas filas: una tabla grande no llena la memoria.
      await c.query(
        `declare filas no scroll cursor for select to_jsonb(t)::text as f from public.${id(tabla)} t`,
      );
      for (;;) {
        const tanda = await filas<{ f: string }>(
          c,
          `fetch ${FILAS} from filas`,
        );
        // Tal cual la escribe Postgres: JSON.parse dañaría los números muy grandes.
        for (const { f } of tanda) yield f;
        fin[tabla] += tanda.length;
        if (tanda.length < FILAS) break;
      }
      await c.query('close filas');
    }
    yield JSON.stringify({ fin });
  } finally {
    await c.query('rollback');
  }
}

/** Las primeras `n` migraciones, en una carpeta aparte. */
function primerasMigraciones(n: number): string {
  const carpeta = mkdtempSync(join(tmpdir(), 'escena-migraciones-'));
  cpSync(MIGRACIONES, carpeta, { recursive: true });
  const indice = join(carpeta, 'meta', '_journal.json');
  const diario = JSON.parse(readFileSync(indice, 'utf8')) as {
    entries: unknown[];
  };
  if (diario.entries.length < n) {
    rmSync(carpeta, { recursive: true });
    throw new Error(
      'La copia es de una versión de Escena más nueva que este código. Actualízalo primero.',
    );
  }
  writeFileSync(
    indice,
    JSON.stringify({ ...diario, entries: diario.entries.slice(0, n) }),
  );
  return carpeta;
}

/**
 * Llena una base VACÍA con una copia. Nunca toca una que ya tenga tablas.
 * `migrar` aplica las migraciones de una carpeta.
 */
export async function restaurar(
  lineas: AsyncIterable<string>,
  c: Consultas,
  migrar: (carpeta: string) => Promise<void>,
): Promise<{ fecha: string; conteos: Conteos }> {
  if ((await tablas(c)).length > 0)
    throw new Error(
      'Esa base ya tiene tablas. Para no borrar nada, solo se restaura en una vacía.',
    );
  const lector = lineas[Symbol.asyncIterator]();
  const primera = await lector.next();
  const { fecha, migraciones } = cabeceraSchema.parse(
    JSON.parse(primera.value as string),
  );
  const carpeta = primerasMigraciones(migraciones);
  try {
    await migrar(carpeta);
  } finally {
    rmSync(carpeta, { recursive: true });
  }

  let conteos: Conteos | undefined;
  await c.query('begin');
  try {
    // Unas tablas dependen de otras, a veces en círculo. Las reglas se quitan mientras se
    // llenan y se vuelven a poner al final: ahí Postgres comprueba que todo cuadre.
    const reglas = await filas<{
      tabla: string;
      nombre: string;
      regla: string;
    }>(
      c,
      `select conrelid::regclass::text as tabla, conname as nombre,
              pg_get_constraintdef(oid) as regla
         from pg_constraint
        where contype = 'f' and connamespace = 'public'::regnamespace`,
    );
    for (const r of reglas)
      await c.query(`alter table ${r.tabla} drop constraint ${id(r.nombre)}`);

    let insertar: ((tanda: string[]) => Promise<void>) | undefined;
    let tanda: string[] = [];
    const vaciar = async () => {
      if (tanda.length > 0) await insertar!(tanda);
      tanda = [];
    };
    const llenas = new Set<string>();
    for (;;) {
      const { value, done } = await lector.next();
      if (done) break;
      const linea = value as string;
      if (conteos) throw new Error('La copia trae datos después del final.');
      if (linea.startsWith('{"tabla":') || linea.startsWith('{"fin":')) {
        const dato: unknown = JSON.parse(linea);
        const tabla = tablaSchema.strict().safeParse(dato);
        const fin = finSchema.strict().safeParse(dato);
        if (tabla.success || fin.success) {
          await vaciar();
          if (tabla.success) {
            llenas.add(tabla.data.tabla);
            insertar = await escritor(c, tabla.data.tabla);
          } else conteos = fin.data!.fin;
          continue;
        }
      }
      if (!insertar) throw new Error('La copia no tiene el orden esperado.');
      tanda.push(linea);
      if (tanda.length === FILAS) await vaciar();
    }
    if (!conteos) throw new Error('La copia está incompleta.');
    for (const r of reglas)
      await c.query(
        `alter table ${r.tabla} add constraint ${id(r.nombre)} ${r.regla}`,
      );
    await ajustarNumeracion(c);
    for (const tabla of llenas) {
      const [t] = await filas<{ n: number }>(
        c,
        `select count(*)::int as n from public.${id(tabla)}`,
      );
      if (t!.n !== conteos[tabla])
        throw new Error(`No cuadra la cantidad de filas de "${tabla}".`);
    }
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  }
  // Lo que haya cambiado en las tablas desde el día de la copia.
  await migrar(MIGRACIONES);
  return { fecha, conteos };
}

async function escritor(c: Consultas, tabla: string) {
  // Las columnas calculadas no se escriben: las vuelve a calcular Postgres.
  const columnas = (
    await filas<{ n: string }>(
      c,
      `select attname as n from pg_attribute
        where attrelid = $1::regclass and attnum > 0 and not attisdropped
          and attgenerated = '' order by attnum`,
      [`public.${id(tabla)}`],
    )
  )
    .map((x) => id(x.n))
    .join(', ');
  const destino = `public.${id(tabla)}`;
  return async (tanda: string[]) => {
    await c.query(
      `insert into ${destino} (${columnas})
       select ${columnas} from jsonb_populate_recordset(null::${destino}, $1::text::jsonb)`,
      [`[${tanda.join(',')}]`],
    );
  };
}

/** Las columnas que se numeran solas siguen después del último número usado. */
async function ajustarNumeracion(c: Consultas): Promise<void> {
  const numeradas = await filas<{ t: string; col: string; sec: string }>(
    c,
    `select format('%I.%I', table_schema, table_name) as t, quote_ident(column_name) as col,
            pg_get_serial_sequence(format('%I.%I', table_schema, table_name), column_name) as sec
       from information_schema.columns
      where table_schema = 'public' and column_default like 'nextval(%'`,
  );
  for (const { t, col, sec } of numeradas)
    await c.query(
      `select setval($1::regclass, coalesce(max(${col}), 0) + 1, false) from ${t}`,
      [sec],
    );
}
