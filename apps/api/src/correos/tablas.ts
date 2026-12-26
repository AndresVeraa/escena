import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

/** Bandeja de desarrollo: los correos se guardan aquí en lugar de enviarse. */
export const correosDesarrollo = pgTable('correos_desarrollo', {
  id: uuid('id').primaryKey().defaultRandom(),
  para: text('para').notNull(),
  asunto: text('asunto').notNull(),
  parrafos: jsonb('parrafos').$type<string[]>().notNull(),
  boton: jsonb('boton').$type<{ texto: string; url: string }>(),
  fecha: timestamp('fecha', { withTimezone: true }).notNull().defaultNow(),
});

/** Producción: correos por enviar. Se borran al enviarse. */
export const correosPendientes = pgTable(
  'correos_pendientes',
  {
    id: uuid('id').primaryKey(),
    /** Cifrado: lleva la dirección de la persona y enlaces de un solo uso. */
    contenido: text('contenido').notNull(),
    intentos: integer('intentos').notNull().default(0),
    proximoIntento: timestamp('proximo_intento', {
      withTimezone: true,
    }).notNull(),
    creado: timestamp('creado', { withTimezone: true }).notNull(),
  },
  (t) => [index('correos_pendientes_proximo').on(t.proximoIntento)],
);
