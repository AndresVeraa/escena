import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { TIPOS_NOTIFICACION } from '@escena/tipos';
import { artistas, canciones } from '../catalogo/tablas.js';
import { usuarios } from '../cuentas/tablas.js';
import { medios } from '../medios/tablas.js';

/** Con milisegundos exactos: las listas se piden "desde esta fecha" y deben coincidir. */
const momento = (nombre: string) =>
  timestamp(nombre, { withTimezone: true, precision: 3 });

const deUsuario = () =>
  uuid('usuario_id')
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' });

export const seguidos = pgTable(
  'seguidos',
  {
    usuarioId: deUsuario(),
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    desde: momento('desde').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.usuarioId, t.artistaId] }),
    index('seguidos_artista').on(t.artistaId),
  ],
);

export const publicaciones = pgTable(
  'publicaciones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    fecha: momento('fecha').notNull().defaultNow(),
    texto: text('texto').notNull().default(''),
    fotoUrl: text('foto_url'),
    /** Qué se ve en la foto, para lectores de pantalla. */
    fotoDescripcion: text('foto_descripcion'),
    /** Canción del catálogo adjunta. */
    cancionId: uuid('cancion_id').references(() => canciones.id, {
      onDelete: 'set null',
    }),
    /** Audio propio de la publicación: nota de voz o demo. */
    audioTitulo: text('audio_titulo'),
    audioUrl: text('audio_url'),
    audioDuracion: integer('audio_duracion'),
    /** Archivos subidos: al borrar la publicación se borran. */
    fotoId: uuid('foto_id').references(() => medios.id, {
      onDelete: 'set null',
    }),
    audioId: uuid('audio_id').references(() => medios.id, {
      onDelete: 'set null',
    }),
    exclusiva: boolean('exclusiva').notNull().default(false),
    explicita: boolean('explicita').notNull().default(false),
    /** La retiró moderación. */
    oculta: boolean('oculta').notNull().default(false),
  },
  (t) => [index('publicaciones_artista_fecha').on(t.artistaId, t.fecha, t.id)],
);

export const comentarios = pgTable(
  'comentarios',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicacionId: uuid('publicacion_id')
      .notNull()
      .references(() => publicaciones.id, { onDelete: 'cascade' }),
    usuarioId: deUsuario(),
    /** Un solo nivel de respuestas. Al borrar un comentario se van las suyas. */
    respuestaA: uuid('respuesta_a').references(
      (): AnyPgColumn => comentarios.id,
      { onDelete: 'cascade' },
    ),
    texto: text('texto').notNull(),
    /** Lo retiró moderación. */
    oculto: boolean('oculto').notNull().default(false),
    fecha: momento('fecha').notNull().defaultNow(),
  },
  (t) => [
    index('comentarios_publicacion').on(t.publicacionId, t.fecha, t.id),
    index('comentarios_respuesta').on(t.respuestaA),
    index('comentarios_usuario').on(t.usuarioId),
  ],
);

export const reaccionesPublicaciones = pgTable(
  'reacciones_publicaciones',
  {
    usuarioId: deUsuario(),
    publicacionId: uuid('publicacion_id')
      .notNull()
      .references(() => publicaciones.id, { onDelete: 'cascade' }),
    fecha: momento('fecha').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.usuarioId, t.publicacionId] }),
    index('reacciones_publicacion').on(t.publicacionId),
  ],
);

export const reaccionesComentarios = pgTable(
  'reacciones_comentarios',
  {
    usuarioId: deUsuario(),
    comentarioId: uuid('comentario_id')
      .notNull()
      .references(() => comentarios.id, { onDelete: 'cascade' }),
    fecha: momento('fecha').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.usuarioId, t.comentarioId] }),
    index('reacciones_comentario').on(t.comentarioId),
  ],
);

/**
 * Guarda de quién y de qué es el aviso, no los nombres ni los textos: si alguien borra
 * su comentario o su cuenta, el aviso desaparece con él.
 */
export const notificaciones = pgTable(
  'notificaciones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: deUsuario(),
    tipo: text('tipo', { enum: TIPOS_NOTIFICACION }).notNull(),
    fecha: momento('fecha').notNull().defaultNow(),
    leida: boolean('leida').notNull().default(false),
    artistaId: uuid('artista_id').references(() => artistas.id, {
      onDelete: 'cascade',
    }),
    autorId: uuid('autor_id').references(() => usuarios.id, {
      onDelete: 'cascade',
    }),
    publicacionId: uuid('publicacion_id').references(() => publicaciones.id, {
      onDelete: 'cascade',
    }),
    comentarioId: uuid('comentario_id').references(() => comentarios.id, {
      onDelete: 'cascade',
    }),
    cancionId: uuid('cancion_id').references(() => canciones.id, {
      onDelete: 'cascade',
    }),
    /** Solo datos públicos del catálogo: título del lanzamiento o lugar de la fecha. */
    detalle: text('detalle'),
  },
  (t) => [index('notificaciones_usuario').on(t.usuarioId, t.fecha, t.id)],
);
