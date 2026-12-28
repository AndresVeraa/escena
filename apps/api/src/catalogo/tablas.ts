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
import { sql } from 'drizzle-orm';
import {
  ESTADOS_LANZAMIENTO,
  ESTADOS_MEDIO,
  ROLES_CREADOR,
  TEMAS_REPRODUCTOR,
  TIPOS_CREDITO,
  TIPOS_LANZAMIENTO,
  TONALIDADES,
  VERIFICACIONES,
  type AvisoAudio,
  type BotonDinamico,
  type Hls,
  type PistaSet,
  type Plataforma,
} from '@escena/tipos';

import { usuarios } from '../cuentas/tablas.js';
import { medios } from '../medios/tablas.js';

const momento = (nombre: string) => timestamp(nombre, { withTimezone: true });
const deMedio = (nombre: string) =>
  uuid(nombre).references(() => medios.id, { onDelete: 'set null' });

/** Lo que se ve mientras no se sube una foto o una portada. */
export const SIN_FOTO = '/estudio/sin-foto.svg';
export const SIN_PORTADA = '/estudio/sin-portada.svg';

/** Prueba de que se confirmaron los derechos al publicar. */
export type PruebaDerechos = {
  version: string;
  texto: string;
  fecha: string;
  ip: string;
};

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
  roles: text('roles', { enum: ROLES_CREADOR })
    .array()
    .notNull()
    .default(['artista']),
  /** Solo lo verificado es público (docs/decisiones.md, Hito 3). */
  verificacion: text('verificacion', { enum: VERIFICACIONES })
    .notNull()
    .default('pendiente'),
  /** Lo retiró moderación. */
  oculto: boolean('oculto').notNull().default(false),
  /** Su cuenta está suspendida: nada suyo se ve mientras dure. */
  suspendido: boolean('suspendido').notNull().default(false),
  /** Lo calcula la base: la única pregunta para saber si algo suyo puede salir al público. */
  publico: boolean('publico')
    .notNull()
    .generatedAlwaysAs(
      sql`verificacion = 'verificado' and not oculto and not suspendido`,
    ),
  fundador: boolean('fundador').notNull().default(false),
  esEjemplo: boolean('es_ejemplo').notNull().default(false),
  fotoUrl: text('foto_url').notNull().default(SIN_FOTO),
  fotoId: deMedio('foto_id'),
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
  recibeFechas: boolean('recibe_fechas').notNull().default(false),
  /** A dónde llegan las solicitudes. Privado: nunca sale en el perfil. */
  correoContacto: text('correo_contacto'),
  rider: text('rider').notNull().default(''),
  bpmMinimo: integer('bpm_minimo'),
  bpmMaximo: integer('bpm_maximo'),
  /** Se mezcla en la muestra de cada beat. */
  marcaVozId: deMedio('marca_voz_id'),
  creadoEn: timestamp('creado_en', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Fotos del kit de prensa. */
export const fotosPrensa = pgTable(
  'fotos_prensa',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    medioId: deMedio('medio_id'),
    archivo: text('archivo').notNull(),
    descripcion: text('descripcion').notNull(),
    descargable: boolean('descargable').notNull().default(false),
    creado: momento('creado').notNull().defaultNow(),
  },
  (t) => [index('fotos_prensa_artista').on(t.artistaId)],
);

/** Sets de DJ: con audio propio, o un enlace a donde ya está publicado. */
export const sets = pgTable(
  'sets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    titulo: text('titulo').notNull(),
    enlace: text('enlace'),
    medioId: deMedio('medio_id'),
    estado: text('estado', { enum: ESTADOS_MEDIO }).notNull().default('lista'),
    audioUrl: text('audio_url'),
    duracionSegundos: integer('duracion_segundos').notNull().default(0),
    picos: jsonb('picos').$type<number[]>().notNull().default([]),
    pistas: jsonb('pistas').$type<PistaSet[]>().notNull().default([]),
    oculto: boolean('oculto').notNull().default(false),
    derechos: jsonb('derechos').$type<PruebaDerechos>(),
    creado: momento('creado').notNull().defaultNow(),
  },
  (t) => [index('sets_artista').on(t.artistaId)],
);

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
    portadaUrl: text('portada_url').notNull().default(SIN_PORTADA),
    portadaId: deMedio('portada_id'),
    /** La fecha la puso el artista (ya había salido en otra parte). */
    fechaElegida: boolean('fecha_elegida').notNull().default(false),
    /** Solo lo publicado es público. */
    estado: text('estado', { enum: ESTADOS_LANZAMIENTO })
      .notNull()
      .default('borrador'),
    /** Cuándo sale, si está programado. */
    publicarEn: momento('publicar_en'),
    publicadoEn: momento('publicado_en'),
    derechos: jsonb('derechos').$type<PruebaDerechos>(),
    creado: momento('creado').notNull().defaultNow(),
  },
  (t) => [
    unique('lanzamientos_artista_slug').on(t.artistaId, t.slug),
    index('lanzamientos_programados').on(t.estado, t.publicarEn),
  ],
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
    audioUrl: text('audio_url').notNull().default(''),
    medioId: deMedio('medio_id'),
    /** Cómo va su audio. Sin "lista" no se puede publicar. */
    estado: text('estado', { enum: ESTADOS_MEDIO }).notNull().default('lista'),
    /** Archivo y segmentos de cada calidad, para armar las listas HLS. */
    hls: jsonb('hls').$type<Hls>(),
    bpm: integer('bpm'),
    tonalidad: text('tonalidad', { enum: TONALIDADES }),
    avisos: jsonb('avisos').$type<AvisoAudio[]>().notNull().default([]),
    /** FLAC, si el original no tiene pérdida. */
    sinPerdidaUrl: text('sin_perdida_url'),
    envolventeUrl: text('envolvente_url'),
    historia: text('historia'),
    explicito: boolean('explicito').notNull().default(false),
    /** Lo marcó moderación: el artista no puede quitarlo. */
    explicitoFijo: boolean('explicito_fijo').notNull().default(false),
    /** La retiró moderación. */
    oculta: boolean('oculta').notNull().default(false),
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
  (t) => [
    index('creditos_cancion').on(t.cancionId),
    index('creditos_artista').on(t.artistaId, t.estado),
  ],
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
    /** Solo las confirmadas salen en el perfil. */
    estado: text('estado', { enum: ['por-confirmar', 'confirmada'] })
      .notNull()
      .default('por-confirmar'),
    /** Nota privada para quien toca. */
    nota: text('nota').notNull().default(''),
  },
  (t) => [index('fechas_artista').on(t.artistaId)],
);
