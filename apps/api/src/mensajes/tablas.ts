import {
  boolean,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { usuarios } from '../cuentas/tablas.js';

const momento = (nombre: string) =>
  timestamp(nombre, { withTimezone: true, precision: 3 });
const deUsuario = (nombre: string) =>
  uuid(nombre)
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' });

/**
 * Una sola conversación por pareja. Al borrarse cualquiera de las dos cuentas se va
 * entera, también para la otra persona (docs/decisiones.md, Hito 3).
 */
export const conversaciones = pgTable(
  'conversaciones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Quien escribió primero. */
    iniciadorId: deUsuario('iniciador_id'),
    receptorId: deUsuario('receptor_id'),
    /**
     * "solicitud": espera al receptor. "eliminada": no la quiso (o no le llegó); quien la
     * envió la sigue viendo como enviada.
     */
    estado: text('estado', { enum: ['solicitud', 'aceptada', 'eliminada'] })
      .notNull()
      .default('solicitud'),
    ultimoEn: momento('ultimo_en').notNull().defaultNow(),
    /** Hasta dónde leyó cada uno. Nunca se le cuenta al otro. */
    leyoIniciador: momento('leyo_iniciador').notNull().defaultNow(),
    leyoReceptor: momento('leyo_receptor'),
  },
  (t) => [
    uniqueIndex('conversaciones_pareja').on(
      sql`least(${t.iniciadorId}, ${t.receptorId})`,
      sql`greatest(${t.iniciadorId}, ${t.receptorId})`,
    ),
    index('conversaciones_iniciador').on(t.iniciadorId, t.ultimoEn),
    index('conversaciones_receptor').on(t.receptorId, t.ultimoEn),
  ],
);

export const mensajes = pgTable(
  'mensajes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversacionId: uuid('conversacion_id')
      .notNull()
      .references(() => conversaciones.id, { onDelete: 'cascade' }),
    autorId: deUsuario('autor_id'),
    texto: text('texto').notNull(),
    fecha: momento('fecha').notNull().defaultNow(),
  },
  (t) => [
    index('mensajes_conversacion').on(t.conversacionId, t.fecha, t.id),
    index('mensajes_autor').on(t.autorId),
  ],
);

export const bloqueos = pgTable(
  'bloqueos',
  {
    usuarioId: deUsuario('usuario_id'),
    bloqueadoId: deUsuario('bloqueado_id'),
    desde: momento('desde').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.usuarioId, t.bloqueadoId] }),
    index('bloqueos_bloqueado').on(t.bloqueadoId),
  ],
);

export const ajustesMensajes = pgTable('ajustes_mensajes', {
  usuarioId: uuid('usuario_id')
    .primaryKey()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  /** Solicitudes de quien no sigue. */
  recibirSolicitudes: boolean('recibir_solicitudes').notNull().default(true),
});
