import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { TIPOS_EVENTO } from '@escena/tipos';
import { artistas } from '../catalogo/tablas.js';
import { usuarios } from '../cuentas/tablas.js';

/** Pedidos para tocar. Se van con la cuenta de quien los hizo o de quien los recibió. */
export const solicitudesFecha = pgTable(
  'solicitudes_fecha',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    artistaId: uuid('artista_id')
      .notNull()
      .references(() => artistas.id, { onDelete: 'cascade' }),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    tipo: text('tipo', { enum: TIPOS_EVENTO }).notNull(),
    fecha: text('fecha').notNull(),
    lugar: text('lugar').notNull(),
    ciudad: text('ciudad').notNull(),
    mensaje: text('mensaje').notNull(),
    estado: text('estado', { enum: ['pendiente', 'aceptada', 'rechazada'] })
      .notNull()
      .default('pendiente'),
    creada: timestamp('creada', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('solicitudes_fecha_artista').on(t.artistaId, t.estado),
    index('solicitudes_fecha_usuario').on(t.usuarioId),
  ],
);
