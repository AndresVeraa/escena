import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { usuarios } from '../cuentas/tablas.js';

const momento = (nombre: string) => timestamp(nombre, { withTimezone: true });

/** Lo que cuenta quien prueba Escena cuando algo no funciona. */
export const fallas = pgTable(
  'fallas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    texto: text('texto').notNull(),
    /** Solo la ruta: sin lo que va después de "?" o "#". */
    pagina: text('pagina').notNull(),
    /** Navegador y tamaño de la pantalla, para repetir el problema. */
    equipo: text('equipo').notNull(),
    creada: momento('creada').notNull().defaultNow(),
    resueltaEn: momento('resuelta_en'),
  },
  (t) => [index('fallas_usuario').on(t.usuarioId)],
);
