import {
  boolean,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

/** Inscripciones a "Muy pronto", con su prueba de consentimiento (Ley 1581 de 2012). */
export const inscripciones = pgTable('lista_espera', {
  id: uuid('id').primaryKey().defaultRandom(),
  correo: text('correo').notNull().unique(),
  fecha: timestamp('fecha', { withTimezone: true }).notNull(),
  ip: text('ip').notNull(),
  /** La persona marcó "Tengo 18 años o más". */
  confirmaMayorDeEdad: boolean('confirma_mayor_de_edad').notNull(),
  /** Textos exactos de las dos casillas que marcó. */
  textosAceptados: jsonb('textos_aceptados')
    .$type<{ edad: string; autorizacion: string }>()
    .notNull(),
  versionConsentimiento: text('version_consentimiento').notNull(),
  /** "sin_confirmar" hasta que exista la doble confirmación por correo. */
  estado: text('estado', { enum: ['sin_confirmar', 'confirmada'] })
    .notNull()
    .default('sin_confirmar'),
});
