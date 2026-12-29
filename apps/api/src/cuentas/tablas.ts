import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  ESTADOS_ACUDIENTE,
  ESTADOS_CUENTA,
  PARENTESCOS,
  ROLES,
} from '@escena/tipos';

const momento = (nombre: string) => timestamp(nombre, { withTimezone: true });

/*
 * Las cuatro primeras tablas son las que necesita Better Auth. Las propiedades en
 * inglés (email, userId…) son los nombres que la librería espera; en la base, las
 * columnas quedan en español.
 */

export const usuarios = pgTable(
  'usuarios',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Nombre de usuario, siempre en minúsculas. No pedimos el nombre real. */
    name: text('nombre_usuario').notNull().unique(),
    email: text('correo').notNull().unique(),
    emailVerified: boolean('correo_confirmado').notNull().default(false),
    image: text('foto_url'),
    createdAt: momento('creado_en').notNull().defaultNow(),
    updatedAt: momento('actualizado_en').notNull().defaultNow(),
    // Campos propios de Escena. Solo los cambia el servidor.
    fechaNacimiento: date('fecha_nacimiento').notNull(),
    rol: text('rol', { enum: ROLES }).notNull().default('fan'),
    estado: text('estado', { enum: ESTADOS_CUENTA })
      .notNull()
      .default('activa'),
    /** Verificación en dos pasos. Obligatoria para moderar. */
    dosPasos: boolean('dos_pasos').notNull().default(false),
    mostrarExplicito: boolean('mostrar_explicito').notNull().default(false),
    /**
     * Aparte del estado: así, que un acudiente autorice otra vez no levanta una suspensión.
     * La fecha vacía es indefinida.
     */
    suspendida: boolean('suspendida').notNull().default(false),
    suspendidaHasta: momento('suspendida_hasta'),
    /** Los menores empiezan con el perfil privado. */
    perfilPrivado: boolean('perfil_privado').notNull().default(false),
    /** Si tiene fecha, la cuenta se borra sola ese día (menor sin autorización). */
    borrarEn: momento('borrar_en'),
  },
  (t) => [index('usuarios_borrar_en').on(t.borrarEn)],
);

export const sesiones = pgTable(
  'sesiones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    expiresAt: momento('vence_en').notNull(),
    ipAddress: text('ip'),
    userAgent: text('navegador'),
    createdAt: momento('creada_en').notNull().defaultNow(),
    updatedAt: momento('actualizada_en').notNull().defaultNow(),
  },
  (t) => [index('sesiones_usuario').on(t.userId)],
);

/** Formas de entrar de cada usuario: hoy contraseña; después, también Google y Apple. */
export const accesos = pgTable(
  'accesos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    accountId: text('cuenta_externa_id').notNull(),
    providerId: text('proveedor').notNull(),
    /** Hash de la contraseña (scrypt). Nunca la contraseña. */
    password: text('contrasena_hash'),
    accessToken: text('token_acceso'),
    refreshToken: text('token_renovacion'),
    idToken: text('token_identidad'),
    accessTokenExpiresAt: momento('token_acceso_vence_en'),
    refreshTokenExpiresAt: momento('token_renovacion_vence_en'),
    scope: text('alcance'),
    createdAt: momento('creado_en').notNull().defaultNow(),
    updatedAt: momento('actualizado_en').notNull().defaultNow(),
  },
  (t) => [index('accesos_usuario').on(t.userId)],
);

/** Enlaces de un solo uso de Better Auth (recuperar contraseña), guardados con hash. */
export const verificaciones = pgTable(
  'verificaciones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    identifier: text('identificador').notNull(),
    value: text('valor').notNull(),
    expiresAt: momento('vence_en').notNull(),
    createdAt: momento('creada_en').notNull().defaultNow(),
    updatedAt: momento('actualizada_en').notNull().defaultNow(),
  },
  (t) => [index('verificaciones_identificador').on(t.identifier)],
);

/** Segundo paso para entrar. Better Auth guarda la clave y los códigos de respaldo cifrados. */
export const dosPasos = pgTable('dos_pasos', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('usuario_id')
    .notNull()
    .unique()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  secret: text('clave').notNull(),
  backupCodes: text('codigos_respaldo').notNull(),
  verified: boolean('confirmado').notNull().default(false),
  failedVerificationCount: integer('fallos').notNull().default(0),
  lockedUntil: momento('bloqueado_hasta'),
});

/** Prueba de cada autorización: qué texto se aceptó, cuándo y desde qué IP. */
export const consentimientos = pgTable(
  'consentimientos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    tipo: text('tipo', {
      enum: [
        'registro',
        'acudiente-autoriza',
        'acudiente-niega',
        'acudiente-revoca',
        'creador',
        'terminos',
      ],
    }).notNull(),
    version: text('version').notNull(),
    textos: jsonb('textos').$type<Record<string, string>>().notNull(),
    fecha: momento('fecha').notNull(),
    ip: text('ip').notNull(),
    /** Quién respondió, cuando fue el acudiente. */
    acudiente: jsonb('acudiente').$type<{
      nombre: string;
      correo: string;
      parentesco: string;
    }>(),
  },
  (t) => [index('consentimientos_usuario').on(t.usuarioId)],
);

/** El acudiente de una cuenta de 14 a 17 años y su enlace vigente. */
export const acudientes = pgTable('acudientes', {
  usuarioId: uuid('usuario_id')
    .primaryKey()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  nombre: text('nombre').notNull(),
  correo: text('correo').notNull(),
  parentesco: text('parentesco', { enum: PARENTESCOS }).notNull(),
  estado: text('estado', { enum: ESTADOS_ACUDIENTE })
    .notNull()
    .default('pendiente'),
  /** SHA-256 del enlace vigente; el enlace solo viaja por correo. */
  tokenHash: text('token_hash').unique(),
  tokenAccion: text('token_accion', { enum: ['responder', 'revocar'] }),
  /** El de responder vence a los 7 días; el de revocar sirve mientras exista la cuenta. */
  tokenVenceEn: momento('token_vence_en'),
  creadoEn: momento('creado_en').notNull().defaultNow(),
});

/**
 * Lo único que queda al borrar una cuenta: que hubo una autorización, cuándo y con qué
 * texto. Sin IP, nombre ni correo; la huella solo permite comprobar un correo que la
 * misma persona nos dé.
 */
export const pruebasConservadas = pgTable('pruebas_consentimiento', {
  id: uuid('id').primaryKey().defaultRandom(),
  huellaCorreo: text('huella_correo').notNull(),
  tipo: text('tipo').notNull(),
  version: text('version').notNull(),
  fecha: momento('fecha').notNull(),
  borradaEn: momento('borrada_en').notNull(),
});
