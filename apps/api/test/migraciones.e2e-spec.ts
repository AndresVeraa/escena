import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

const CARPETA = resolve(import.meta.dirname, '../migraciones');
type Diario = { entries: { tag: string }[] };
const leerDiario = (carpeta: string) =>
  JSON.parse(
    readFileSync(join(carpeta, 'meta/_journal.json'), 'utf8'),
  ) as Diario;

/** Lo que habría en la base al terminar el Hito 1. */
const DATOS_HITO_1 = `
insert into usuarios (id, nombre_usuario, correo, fecha_nacimiento)
  values ('00000000-0000-4000-8000-000000000001', 'ana', 'ana@correo.com', '1990-01-01');
insert into accesos (usuario_id, cuenta_externa_id, proveedor, contrasena_hash)
  values ('00000000-0000-4000-8000-000000000001', 'ana', 'credential', 'hash');
insert into acudientes (usuario_id, nombre, correo, parentesco)
  values ('00000000-0000-4000-8000-000000000001', 'María', 'maria@correo.com', 'madre');
insert into consentimientos (usuario_id, tipo, version, textos, fecha, ip)
  values ('00000000-0000-4000-8000-000000000001', 'registro', '1', '{}', now(), '203.0.113.1');
insert into artistas (id, slug, nombre, ciudad, generos, foto_url, colores, boton_dinamico)
  values ('00000000-0000-4000-8000-000000000002', 'uno', 'Uno', 'Cúcuta', '{Rap}', 'a', '[]', '{}');
insert into lanzamientos (id, artista_id, slug, titulo, tipo, fecha, portada_url)
  values ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'ep', 'EP', 'ep', '2026-01-01', 'a');
insert into canciones (artista_id, lanzamiento_id, slug, orden, titulo, duracion_segundos, audio_url)
  values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'a', 1, 'A', 60, 'a');
`;
const TABLAS = [
  'usuarios',
  'accesos',
  'acudientes',
  'consentimientos',
  'artistas',
  'lanzamientos',
  'canciones',
];

describe('Migraciones', () => {
  it('una base del Hito 1 con datos llega a la versión de hoy sin perder nada', async () => {
    const vieja = mkdtempSync(join(tmpdir(), 'escena-migraciones-'));
    const base = await PGlite.create({ extensions: { pg_trgm, unaccent } });
    try {
      cpSync(CARPETA, vieja, { recursive: true });
      const diario = leerDiario(vieja);
      diario.entries = diario.entries.slice(0, 1);
      writeFileSync(join(vieja, 'meta/_journal.json'), JSON.stringify(diario));
      const db = drizzle({ client: base });
      await migrate(db, { migrationsFolder: vieja });
      await base.exec(DATOS_HITO_1);
      const leer = async () =>
        Promise.all(
          TABLAS.map(
            async (t) => (await base.query(`select * from ${t}`)).rows,
          ),
        );
      const antes = await leer();
      expect(antes.every((filas) => filas.length === 1)).toBe(true);

      await migrate(db, { migrationsFolder: CARPETA });
      // Puede haber columnas nuevas; las de antes siguen iguales.
      expect(await leer()).toMatchObject(antes);
    } finally {
      await base.close();
      rmSync(vieja, { recursive: true });
    }
  });

  it('ninguna borra tablas, columnas ni filas', () => {
    for (const { tag } of leerDiario(CARPETA).entries) {
      const texto = readFileSync(join(CARPETA, `${tag}.sql`), 'utf8');
      expect(texto, tag).not.toMatch(
        /\bdrop\s+(table|column|schema)\b|^\s*truncate\b|\bdelete\s+from\b/im,
      );
    }
  });
});
