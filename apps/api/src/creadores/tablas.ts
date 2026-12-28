import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { usuarios } from '../cuentas/tablas.js';

const momento = (nombre: string) => timestamp(nombre, { withTimezone: true });

/** Códigos para los fundadores que invita Escena. Sirven una vez y se guardan con huella. */
export const codigosFundador = pgTable(
  'codigos_fundador',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    huella: text('huella').notNull().unique(),
    /** Para reconocerlo en la lista ("Camilo, viernes"). Sin datos sensibles. */
    nota: text('nota').notNull().default(''),
    creado: momento('creado').notNull().defaultNow(),
    venceEn: momento('vence_en').notNull(),
    usadoEn: momento('usado_en'),
    usadoPor: uuid('usado_por').references(() => usuarios.id, {
      onDelete: 'set null',
    }),
  },
  (t) => [index('codigos_fundador_usado_por').on(t.usadoPor)],
);
