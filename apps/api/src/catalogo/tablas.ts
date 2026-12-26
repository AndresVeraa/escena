import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  TEMAS_REPRODUCTOR,
  TIPOS_CREDITO,
  TIPOS_LANZAMIENTO,
  type BotonDinamico,
  type Plataforma,
} from '@escena/tipos';

import { usuarios } from '../cuentas/tablas.js';

export const artistas = pgTable('artistas', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** La cuenta que lo maneja. null mientras nadie lo haya reclamado (artistas de ejemplo). */
  usuarioId: uuid('usuario_id')
    .unique()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  /** escena.co/slug, siempre en minúsculas. */
  slug: text('slug').notNull().unique(),
  nombre: text('nombre').notNull(),
  ciudad: text('ciudad').notNull(),
  generos: text('generos').array().notNull(),
  biografiaCorta: text('biografia_corta').notNull().default(''),
  biografia: text('biografia').notNull().default(''),
  fundador: boolean('fundador').notNull().default(false),
  esEjemplo: boolean('es_ejemplo').notNull().default(false),
  fotoUrl: text('foto_url').notNull(),
  colores: jsonb('colores')
    .$type<{ primario: string; secundario: string }>()
    .notNull(),
  enlaces: jsonb('enlaces')
    .$type<{ plataforma: Plataforma; url: string }[]>()
    .notNull()
    .default([]),
  botonDinamico: jsonb('boton_dinamico').$type<BotonDinamico>().notNull(),
  tema: text('tema', { enum: TEMAS_REPRODUCTOR })
    .notNull()
    .default('tocadiscos'),
  creadoEn: timestamp('creado_en', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const lanzamientos = pgTable(
  'lanzamientos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    /** Nombre corto que se ve en las direcciones; único dentro del artista. */
    slug: text('slug').notNull(),
    titulo: text('titulo').notNull(),
    tipo: text('tipo', { enum: TIPOS_LANZAMIENTO }).notNull(),
    fecha: date('fecha').notNull(),
    portadaUrl: text('portada_url').notNull(),
  },
  (t) => [unique('lanzamientos_artista_slug').on(t.artistaId, t.slug)],
);

export const canciones = pgTable(
  'canciones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Repetido aquí para que el slug sea único dentro del artista, no del lanzamiento. */
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    lanzamientoId: uuid('lanzamiento_id')
      .notNull()
      .references(() => lanzamientos.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    /** Lugar en el disco, desde 1. */
    orden: integer('orden').notNull(),
    titulo: text('titulo').notNull(),
    duracionSegundos: integer('duracion_segundos').notNull(),
    /** Referencia al almacén (AAC 256 kbps) o ruta pública de la web. */
    audioUrl: text('audio_url').notNull(),
    /** FLAC, si el original no tiene pérdida. */
    sinPerdidaUrl: text('sin_perdida_url'),
    envolventeUrl: text('envolvente_url'),
    historia: text('historia'),
    explicito: boolean('explicito').notNull().default(false),
  },
  (t) => [
    unique('canciones_artista_slug').on(t.artistaId, t.slug),
    unique('canciones_lanzamiento_orden').on(t.lanzamientoId, t.orden),
  ],
);

/** Quién hizo qué en una canción. El enlace al perfil aparece solo si lo confirmó. */
export const creditos = pgTable(
  'creditos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cancionId: uuid('cancion_id')
      .notNull()
      .references(() => canciones.id, { onDelete: 'cascade' }),
    orden: integer('orden').notNull(),
    tipo: text('tipo', { enum: TIPOS_CREDITO }).notNull(),
    nombre: text('nombre').notNull(),
    /** El perfil acreditado con @, si lo hay. */
    artistaId: uuid('artista_id').references(() => artistas.id, {
      onDelete: 'set null',
    }),
    estado: text('estado', { enum: ['pendiente', 'confirmado', 'rechazado'] })
      .notNull()
      .default('pendiente'),
  },
  (t) => [index('creditos_cancion').on(t.cancionId)],
);

export const fechasConciertos = pgTable(
  'fechas_conciertos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    /** Hora en ISO 8601 con su zona horaria, tal como se anunció. */
    fecha: text('fecha').notNull(),
    lugar: text('lugar').notNull(),
    ciudad: text('ciudad').notNull(),
    boletasUrl: text('boletas_url'),
  },
  (t) => [index('fechas_artista').on(t.artistaId)],
);
