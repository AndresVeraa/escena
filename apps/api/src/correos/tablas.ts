import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Bandeja de desarrollo: los correos se guardan aquí en lugar de enviarse. */
export const correosDesarrollo = pgTable('correos_desarrollo', {
  id: uuid('id').primaryKey().defaultRandom(),
  para: text('para').notNull(),
  asunto: text('asunto').notNull(),
  parrafos: jsonb('parrafos').$type<string[]>().notNull(),
  boton: jsonb('boton').$type<{ texto: string; url: string }>(),
  fecha: timestamp('fecha', { withTimezone: true }).notNull().defaultNow(),
});
