import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { MOTIVOS_REPORTE, TIPOS_REPORTABLES } from '@escena/tipos';
import { usuarios } from '../cuentas/tablas.js';

/** Reportes de la comunidad. Se atienden en el panel de moderación (Hito 4). */
export const reportes = pgTable(
  'reportes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Si quien reportó borra su cuenta, el reporte sigue, sin su nombre. */
    usuarioId: uuid('usuario_id').references(() => usuarios.id, {
      onDelete: 'set null',
    }),
    tipo: text('tipo', { enum: TIPOS_REPORTABLES }).notNull(),
    objetoId: uuid('objeto_id').notNull(),
    motivo: text('motivo', { enum: MOTIVOS_REPORTE }).notNull(),
    detalle: text('detalle').notNull().default(''),
    /**
     * Copia de lo reportado cuando es privado (una conversación, una solicitud de fecha):
     * moderación no puede leer nada que nadie haya reportado.
     */
    copia:
      jsonb('copia').$type<{ de?: string; texto: string; fecha?: string }[]>(),
    estado: text('estado', { enum: ['pendiente', 'atendido'] })
      .notNull()
      .default('pendiente'),
    fecha: timestamp('fecha', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Reportar dos veces lo mismo no lo hace más grave.
    unique('reportes_usuario_objeto').on(t.usuarioId, t.tipo, t.objetoId),
    index('reportes_pendientes').on(t.estado, t.fecha),
  ],
);
