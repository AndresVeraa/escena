import {
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { artistas } from '../catalogo/tablas.js';

/**
 * Solo cuentas por día: cuántas escuchas tuvo una canción, no quién la escuchó.
 * `objeto`: id de la canción, plataforma del clic, o "perfil".
 */
export const metricas = pgTable(
  'metricas',
  {
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    tipo: text('tipo', { enum: ['escucha', 'visita', 'clic'] }).notNull(),
    objeto: text('objeto').notNull(),
    dia: date('dia').notNull(),
    cantidad: integer('cantidad').notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.artistaId, t.tipo, t.objeto, t.dia] }),
    index('metricas_tipo_dia').on(t.tipo, t.dia),
    index('metricas_objeto').on(t.objeto),
  ],
);
