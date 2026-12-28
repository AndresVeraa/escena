import { z } from 'zod';
import {
  NOMBRES_CREDITO,
  TIPOS_CREDITO,
  TIPOS_LANZAMIENTO,
  urlRecursoSchema,
} from './artista.js';
import {
  avisoAudioSchema,
  bpmSchema,
  ESTADOS_MEDIO,
  TONALIDADES,
} from './medios.js';
import { lineaLibre, textoOpcional } from './texto.js';

export const ESTADOS_LANZAMIENTO = [
  'borrador',
  'programado',
  'publicado',
] as const;
export type EstadoLanzamiento = (typeof ESTADOS_LANZAMIENTO)[number];

/** Lo que se confirma en cada publicación de música. No se edita: se agrega otra versión. */
export const TEXTOS_DERECHOS = {
  '2026-12-28':
    'Esta música es mía o tengo los derechos para publicarla en Escena. Si incluye samples, un remix o un edit de otra persona, tengo su permiso.',
} as const;
export type VersionDerechos = keyof typeof TEXTOS_DERECHOS;
export const VERSION_DERECHOS: VersionDerechos = '2026-12-28';
export const derechosSchema = {
  derechos: z.literal(true, {
    error: 'Confirma que tienes los derechos de esta música.',
  }),
  versionDerechos: z.enum(
    Object.keys(TEXTOS_DERECHOS) as [VersionDerechos, ...VersionDerechos[]],
  ),
};

export const creditoEstudioSchema = z.object({
  id: z.uuid(),
  tipo: z.enum(TIPOS_CREDITO),
  nombre: z.string(),
  /** Con perfil en Escena, tiene que confirmarlo. */
  conPerfil: z.boolean(),
  estado: z.enum(['pendiente', 'confirmado', 'rechazado']),
});
export type CreditoEstudio = z.infer<typeof creditoEstudioSchema>;

export const cancionEstudioSchema = z.object({
  id: z.uuid(),
  medioId: z.uuid().nullable(),
  archivo: z.string().nullable(),
  tamano: z.number().int().nullable(),
  titulo: z.string(),
  slug: z.string(),
  estado: z.enum(ESTADOS_MEDIO),
  error: z.string().nullable(),
  duracionSegundos: z.number().int(),
  bpm: z.number().int().nullable(),
  tonalidad: z.enum(TONALIDADES).nullable(),
  sinPerdida: z.boolean(),
  explicito: z.boolean(),
  /** Lo marcó moderación: no se puede desmarcar. */
  explicitoFijo: z.boolean(),
  /** Moderación la retiró: nadie más la oye. */
  retirada: z.boolean(),
  historia: z.string(),
  avisos: z.array(avisoAudioSchema),
  creditos: z.array(creditoEstudioSchema),
  audioUrl: urlRecursoSchema.nullable(),
  escuchas: z.number().int(),
});
export type CancionEstudio = z.infer<typeof cancionEstudioSchema>;

export const resumenLanzamientoSchema = z.object({
  id: z.uuid(),
  titulo: z.string(),
  tipo: z.enum(TIPOS_LANZAMIENTO),
  estado: z.enum(ESTADOS_LANZAMIENTO),
  fecha: z.iso.date(),
  publicarEn: z.iso.datetime().nullable(),
  portadaUrl: urlRecursoSchema,
  canciones: z.number().int(),
  listas: z.number().int(),
  escuchas: z.number().int(),
});
export type ResumenLanzamiento = z.infer<typeof resumenLanzamientoSchema>;
export const listaLanzamientosSchema = z.array(resumenLanzamientoSchema);

export const lanzamientoEstudioSchema = resumenLanzamientoSchema
  .omit({ canciones: true, listas: true, escuchas: true })
  .extend({
    /** Todavía no tiene una portada propia. */
    sinPortada: z.boolean(),
    canciones: z.array(cancionEstudioSchema),
  });
export type LanzamientoEstudio = z.infer<typeof lanzamientoEstudioSchema>;

const listaMedios = z
  .array(z.uuid())
  .min(1)
  .max(40)
  .refine((ids) => new Set(ids).size === ids.length);
export const crearLanzamientoSchema = z.strictObject({ medios: listaMedios });
export type CrearLanzamiento = z.infer<typeof crearLanzamientoSchema>;

export const editarLanzamientoSchema = z
  .strictObject({
    titulo: lineaLibre(120).optional(),
    tipo: z.enum(TIPOS_LANZAMIENTO).optional(),
    /** Día en que salió, si ya estaba en otras plataformas. */
    fecha: z.iso.date().optional(),
    portadaId: z.uuid().optional(),
  })
  .refine((c) => Object.keys(c).length > 0);
export type EditarLanzamiento = z.infer<typeof editarLanzamientoSchema>;

export const editarCancionSchema = z
  .strictObject({
    titulo: lineaLibre(120).optional(),
    historia: textoOpcional(5000).optional(),
    explicito: z.boolean().optional(),
    bpm: bpmSchema.nullable().optional(),
    tonalidad: z.enum(TONALIDADES).nullable().optional(),
    /** Responde el aviso del silencio: recortarlo o conservarlo. */
    silencio: z.enum(['recortar', 'conservar']).optional(),
  })
  .refine((c) => Object.keys(c).length > 0);
export type EditarCancion = z.infer<typeof editarCancionSchema>;

export const ordenCancionesSchema = z.strictObject({ canciones: listaMedios });
export type OrdenCanciones = z.infer<typeof ordenCancionesSchema>;

export const publicarLanzamientoSchema = z.strictObject({
  ...derechosSchema,
  /** Para programarlo. Sin fecha, sale ya. */
  publicarEn: z.iso.datetime({ offset: true }).optional(),
});
export type PublicarLanzamiento = z.infer<typeof publicarLanzamientoSchema>;

export const nuevoCreditoSchema = z
  .strictObject({
    tipo: z.enum(TIPOS_CREDITO, { error: 'Elige qué hizo.' }),
    /** Alguien con perfil en Escena… */
    artistaId: z.uuid().optional(),
    /** …o solo su nombre. */
    nombre: lineaLibre(80).optional(),
  })
  .refine((c) => (c.artistaId === undefined) !== (c.nombre === undefined), {
    path: ['nombre'],
    message: 'Escribe quién lo hizo.',
  });
export type NuevoCredito = z.infer<typeof nuevoCreditoSchema>;

/** Un crédito que alguien le dio a quien mira. */
export const creditoRecibidoSchema = z.object({
  id: z.uuid(),
  tipo: z.enum(TIPOS_CREDITO),
  estado: z.enum(['pendiente', 'confirmado', 'rechazado']),
  cancion: z.string(),
  portadaUrl: urlRecursoSchema,
  de: z.object({ nombre: z.string(), slug: z.string() }),
  /** null mientras la canción no sea pública. */
  ruta: z.string().nullable(),
});
export type CreditoRecibido = z.infer<typeof creditoRecibidoSchema>;
export const creditosRecibidosSchema = z.array(creditoRecibidoSchema);
export const responderCreditoSchema = z.strictObject({
  confirma: z.boolean(),
});
export type ResponderCredito = z.infer<typeof responderCreditoSchema>;
export const nombreCredito = (t: (typeof TIPOS_CREDITO)[number]) =>
  NOMBRES_CREDITO[t];
