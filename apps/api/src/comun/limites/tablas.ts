import { index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/** Contadores de intentos (inicio de sesión, registro, lista de espera…). */
export const limites = pgTable(
  'limites',
  {
    /** Huella de la acción y de quién la hace: nunca la IP o el correo en claro. */
    clave: text('clave').primaryKey(),
    intentos: integer('intentos').notNull(),
    reiniciaEn: timestamp('reinicia_en', { withTimezone: true }).notNull(),
  },
  (t) => [index('limites_reinicia_en').on(t.reiniciaEn)],
);
