import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { MEDIDAS, MOTIVOS_REPORTE, TIPOS_REPORTABLES } from '@escena/tipos';
import { usuarios } from '../cuentas/tablas.js';

const momento = (nombre: string) => timestamp(nombre, { withTimezone: true });

/** Un archivo de lo reportado. La clave nunca sale de la API. */
export type ArchivoDeCaso = { clase: 'imagen' | 'audio'; clave: string };

/** Todos los reportes de una misma cosa van a un solo caso. */
export const casos = pgTable(
  'casos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    numero: serial('numero').notNull(),
    /** Tipo, objeto y cuenta: en una conversación, cada persona puede reportar a la otra. */
    clave: text('clave').notNull(),
    tipo: text('tipo', { enum: TIPOS_REPORTABLES }).notNull(),
    objetoId: uuid('objeto_id').notNull(),
    /** Sin relación con la tabla de usuarios: el caso sigue si la cuenta se borra. */
    autorId: uuid('autor_id'),
    autorNombre: text('autor_nombre'),
    /** Copia de lo que decía al reportarlo, por si lo borran. */
    titulo: text('titulo').notNull().default(''),
    texto: text('texto').notNull().default(''),
    archivos: jsonb('archivos').$type<ArchivoDeCaso[]>().notNull().default([]),
    medios: uuid('medios').array().notNull().default([]),
    urgente: boolean('urgente').notNull().default(false),
    /** Se ocultó con el primer reporte, antes de revisarlo. */
    ocultoPreventivo: boolean('oculto_preventivo').notNull().default(false),
    /** No se borra a los 6 meses: prueba de un delito, hasta que se defina con el abogado. */
    conservar: boolean('conservar').notNull().default(false),
    estado: text('estado', { enum: ['abierto', 'cerrado'] })
      .notNull()
      .default('abierto'),
    descartado: boolean('descartado').notNull().default(false),
    abierto: momento('abierto_en').notNull().defaultNow(),
    cerrado: momento('cerrado_en'),
  },
  (t) => [
    uniqueIndex('casos_abiertos')
      .on(t.clave)
      .where(sql`estado = 'abierto'`),
    index('casos_cola').on(t.estado, t.urgente, t.abierto),
    index('casos_clave').on(t.clave),
  ],
);

/** Reportes de la comunidad. */
export const reportes = pgTable(
  'reportes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casoId: uuid('caso_id').references(() => casos.id, { onDelete: 'cascade' }),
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
    fecha: momento('fecha').notNull().defaultNow(),
  },
  (t) => [
    // Reportar dos veces lo mismo no lo hace más grave.
    unique('reportes_usuario_caso').on(t.usuarioId, t.casoId),
    index('reportes_pendientes').on(t.estado, t.fecha),
    index('reportes_caso').on(t.casoId),
  ],
);

/** Lo que se decidió sobre una cuenta o su contenido, y la apelación, si la hubo. */
export const medidas = pgTable(
  'medidas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casoId: uuid('caso_id').references(() => casos.id, {
      onDelete: 'set null',
    }),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    tipo: text('tipo', { enum: MEDIDAS }).notNull(),
    motivo: text('motivo', { enum: MOTIVOS_REPORTE }).notNull(),
    explicacion: text('explicacion').notNull(),
    /** Sobre qué: se repite aquí porque el caso se borra antes que la medida. */
    sobre: text('sobre').notNull(),
    objetoTipo: text('objeto_tipo', { enum: TIPOS_REPORTABLES }).notNull(),
    objetoId: uuid('objeto_id').notNull(),
    /** Además de la medida, el contenido quedó oculto. */
    oculto: boolean('oculto').notNull(),
    hasta: momento('hasta'),
    estado: text('estado', { enum: ['vigente', 'cumplida', 'levantada'] })
      .notNull()
      .default('vigente'),
    fecha: momento('fecha').notNull().defaultNow(),
    /** Quién la tomó. Sin relación: la cuenta puede dejar de existir. */
    moderadorId: uuid('moderador_id').notNull(),
    /** SHA-256 del enlace para apelar; el enlace solo viaja por correo. */
    tokenHash: text('token_hash').notNull().unique(),
    apelarHasta: momento('apelar_hasta').notNull(),
    apelacion: text('apelacion'),
    apelada: momento('apelada_en'),
    respuesta: text('respuesta'),
    respondida: momento('respondida_en'),
  },
  (t) => [
    index('medidas_usuario').on(t.usuarioId, t.fecha),
    index('medidas_objeto').on(t.objetoId),
    index('medidas_vencen').on(t.estado, t.hasta),
  ],
);

/**
 * Quién hizo qué y cuándo. La base rechaza cambiar o borrar filas (ver la migración):
 * ni la API ni alguien con acceso a ella puede reescribir la historia.
 */
export const acciones = pgTable(
  'acciones_moderacion',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    fecha: momento('fecha').notNull().defaultNow(),
    moderadorId: uuid('moderador_id').notNull(),
    /** Su nombre de usuario ese día. */
    moderador: text('moderador').notNull(),
    accion: text('accion').notNull(),
    casoId: uuid('caso_id'),
    casoNumero: integer('caso_numero'),
    detalle: text('detalle').notNull().default(''),
    nota: text('nota').notNull().default(''),
  },
  (t) => [
    index('acciones_caso').on(t.casoId),
    index('acciones_moderador').on(t.moderadorId, t.id),
  ],
);
