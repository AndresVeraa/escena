import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { AMBIENTES, ESTADOS_MEDIO, TONALIDADES } from '@escena/tipos';
import { artistas, type PruebaDerechos } from '../catalogo/tablas.js';
import { medios } from '../medios/tablas.js';

export const beats = pgTable(
  'beats',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    medioId: uuid('medio_id').references(() => medios.id, {
      onDelete: 'set null',
    }),
    titulo: text('titulo').notNull(),
    bpm: integer('bpm'),
    tonalidad: text('tonalidad', { enum: TONALIDADES }),
    genero: text('genero'),
    ambiente: text('ambiente', { enum: AMBIENTES }),
    licenciarUrl: text('licenciar_url'),
    estado: text('estado', { enum: ESTADOS_MEDIO })
      .notNull()
      .default('pendiente'),
    /** Lo que suena en el catálogo: la muestra, nunca el original. */
    audioUrl: text('audio_url'),
    protegida: boolean('protegida').notNull().default(false),
    duracionSegundos: integer('duracion_segundos').notNull().default(0),
    picos: jsonb('picos').$type<number[]>().notNull().default([]),
    publicado: boolean('publicado').notNull().default(false),
    /** Lo retiró moderación. */
    oculto: boolean('oculto').notNull().default(false),
    derechos: jsonb('derechos').$type<PruebaDerechos>(),
    creado: timestamp('creado', { withTimezone: true, precision: 3 })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('beats_artista').on(t.artistaId),
    index('beats_catalogo').on(t.publicado, t.creado),
  ],
);
