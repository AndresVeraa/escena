import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { canciones } from '../catalogo/tablas.js';
import { usuarios } from '../cuentas/tablas.js';

const momento = (nombre: string) =>
  timestamp(nombre, { withTimezone: true, precision: 3 });

export const guardadas = pgTable(
  'canciones_guardadas',
  {
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    cancionId: uuid('cancion_id')
      .notNull()
      .references(() => canciones.id, { onDelete: 'cascade' }),
    desde: momento('desde').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.usuarioId, t.cancionId] })],
);

export const playlists = pgTable(
  'playlists',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    nombre: text('nombre').notNull(),
    descripcion: text('descripcion').notNull().default(''),
    publica: boolean('publica').notNull().default(false),
    /** La retiró moderación: solo la ve quien la hizo. */
    oculta: boolean('oculta').notNull().default(false),
    creadaEn: momento('creada_en').notNull().defaultNow(),
    actualizadaEn: momento('actualizada_en').notNull().defaultNow(),
  },
  (t) => [index('playlists_usuario').on(t.usuarioId)],
);

export const playlistsCanciones = pgTable(
  'playlists_canciones',
  {
    playlistId: uuid('playlist_id')
      .notNull()
      .references(() => playlists.id, { onDelete: 'cascade' }),
    cancionId: uuid('cancion_id')
      .notNull()
      .references(() => canciones.id, { onDelete: 'cascade' }),
    orden: integer('orden').notNull(),
  },
  (t) => [primaryKey({ columns: [t.playlistId, t.cancionId] })],
);
