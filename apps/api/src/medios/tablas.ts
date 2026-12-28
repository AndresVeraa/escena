import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  ESTADOS_MEDIO,
  PROPOSITOS_MEDIO,
  type OpcionesMedio,
  type ResultadoMedio,
} from '@escena/tipos';
import { usuarios } from '../cuentas/tablas.js';

const momento = (nombre: string) => timestamp(nombre, { withTimezone: true });

/**
 * Cada archivo que alguien sube, y a la vez la cola de lo que falta procesar: el worker
 * toma los "pendiente". Los demás módulos guardan el id del medio, no sus archivos.
 */
export const medios = pgTable(
  'medios',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** null: su dueño borró la cuenta y los archivos esperan la limpieza. */
    usuarioId: uuid('usuario_id').references(() => usuarios.id, {
      onDelete: 'set null',
    }),
    proposito: text('proposito', { enum: PROPOSITOS_MEDIO }).notNull(),
    /** Nombre original, solo para proponer el título y reanudar. Nunca es una ruta. */
    nombre: text('nombre').notNull(),
    tamano: bigint('tamano', { mode: 'number' }).notNull(),
    /** Identificador de la subida por partes en el almacén. */
    subida: text('subida').notNull(),
    estado: text('estado', { enum: ESTADOS_MEDIO })
      .notNull()
      .default('subiendo'),
    opciones: jsonb('opciones').$type<OpcionesMedio>().notNull().default({}),
    resultado: jsonb('resultado').$type<ResultadoMedio>(),
    /** Carpeta de los archivos ya procesados: cambia si se vuelve a procesar. */
    version: integer('version').notNull().default(0),
    error: text('error'),
    intentos: integer('intentos').notNull().default(0),
    reservadoHasta: momento('reservado_hasta'),
    /** Alguna canción, foto o publicación lo usa. Si no, se borra a los pocos días. */
    enUso: boolean('en_uso').notNull().default(false),
    /** Prueba de un caso de moderación: no se borra aunque su dueño lo quite. */
    retenido: boolean('retenido').notNull().default(false),
    creado: momento('creado').notNull().defaultNow(),
    actualizado: momento('actualizado').notNull().defaultNow(),
  },
  (t) => [
    index('medios_usuario').on(t.usuarioId),
    index('medios_cola').on(t.estado, t.actualizado),
  ],
);
