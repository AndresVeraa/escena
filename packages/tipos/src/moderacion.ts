import { z } from 'zod';
import { PLATAFORMAS, urlRecursoSchema, urlSeguraSchema } from './artista.js';
import { ROLES_CREADOR, VERIFICACIONES } from './creadores.js';
import {
  nombreUsuarioSchema,
  PARENTESCOS,
  soloTokenSchema,
} from './cuentas.js';
import {
  MOTIVOS_REPORTE,
  TIPOS_REPORTABLES,
  type TipoReportable,
} from './social.js';
import { textoLibre, textoOpcional, lineaLibre } from './texto.js';

/** Qué se puede hacer con un caso, además de descartarlo. */
export const MEDIDAS = [
  'ocultar',
  'explicito',
  'advertir',
  'suspender',
] as const;
export type Medida = (typeof MEDIDAS)[number];

export const DURACIONES = ['7', '30', 'indefinida'] as const;
export type Duracion = (typeof DURACIONES)[number];
export const NOMBRES_DURACION: Record<Duracion, string> = {
  '7': '7 días',
  '30': '30 días',
  indefinida: 'Indefinida',
};

/** Días para apelar una medida. */
export const DIAS_PARA_APELAR = 15;

export const NOMBRES_TIPO: Record<TipoReportable, string> = {
  publicacion: 'Publicación',
  comentario: 'Comentario',
  cancion: 'Canción',
  playlist: 'Playlist',
  artista: 'Perfil de creador',
  beat: 'Beat',
  set: 'Set',
  conversacion: 'Conversación',
  'solicitud-fecha': 'Solicitud de fecha',
};
/** Lo privado no se oculta: se actúa sobre la cuenta. */
export const sePuedeOcultar = (tipo: TipoReportable): boolean =>
  tipo !== 'conversacion' && tipo !== 'solicitud-fecha';
export const sePuedeMarcar = (tipo: TipoReportable): boolean =>
  tipo === 'cancion' || tipo === 'publicacion';

const nota = textoOpcional(500).default('');
export const resolverCasoSchema = z.discriminatedUnion('decision', [
  z.strictObject({ decision: z.literal('descartar'), nota }),
  z.strictObject({
    decision: z.enum(['ocultar', 'explicito', 'advertir']),
    motivo: z.enum(MOTIVOS_REPORTE, { error: 'Elige un motivo.' }),
    /** Lo que lee la persona en el correo. */
    explicacion: textoLibre(1000),
    nota,
  }),
  z.strictObject({
    decision: z.literal('suspender'),
    motivo: z.enum(MOTIVOS_REPORTE, { error: 'Elige un motivo.' }),
    explicacion: textoLibre(1000),
    duracion: z.enum(DURACIONES, { error: 'Elige cuánto dura.' }),
    /** También se oculta lo reportado, y sigue oculto cuando termine la suspensión. */
    ocultar: z.boolean(),
    nota,
  }),
]);
export type ResolverCaso = z.infer<typeof resolverCasoSchema>;

// --- Casos ---

export const resumenCasoSchema = z.object({
  id: z.uuid(),
  numero: z.number().int(),
  tipo: z.enum(TIPOS_REPORTABLES),
  motivos: z.array(z.enum(MOTIVOS_REPORTE)),
  reportes: z.number().int(),
  fecha: z.iso.datetime(),
  /** Reportado como contenido sexual con menores: va primero y lo decide administración. */
  urgente: z.boolean(),
  extracto: z.string(),
  autor: z.string().nullable(),
});
export type ResumenCaso = z.infer<typeof resumenCasoSchema>;
export const listaCasosSchema = z.array(resumenCasoSchema);

const medidaTomadaSchema = z.object({
  id: z.uuid(),
  tipo: z.enum(MEDIDAS),
  motivo: z.enum(MOTIVOS_REPORTE),
  explicacion: z.string(),
  fecha: z.iso.datetime(),
  /** Fin de la suspensión; null si es indefinida o no es una suspensión. */
  hasta: z.iso.datetime().nullable(),
  oculto: z.boolean(),
  estado: z.enum(['vigente', 'cumplida', 'levantada']),
});
export type MedidaTomada = z.infer<typeof medidaTomadaSchema>;
/** Las que recibió una cuenta, para que las pueda leer. */
export const medidasSchema = z.array(medidaTomadaSchema);

export const accionRegistradaSchema = z.object({
  id: z.number().int(),
  fecha: z.iso.datetime(),
  quien: z.string(),
  accion: z.string(),
  detalle: z.string(),
  nota: z.string(),
  caso: z.number().int().nullable(),
  casoId: z.uuid().nullable(),
});
export type AccionRegistrada = z.infer<typeof accionRegistradaSchema>;

export const detalleCasoSchema = resumenCasoSchema.extend({
  estado: z.enum(['abierto', 'cerrado']),
  /** Copia de lo que decía cuando se reportó. */
  contenido: z.object({
    titulo: z.string(),
    texto: z.string(),
    /** Dónde está, si sigue siendo público. */
    ruta: z.string().nullable(),
    oculto: z.boolean(),
    explicito: z.boolean(),
    borrado: z.boolean(),
  }),
  /** Se ven dentro del panel, sin opción de descarga. */
  archivos: z.array(
    z.object({ clase: z.enum(['imagen', 'audio']), url: z.string() }),
  ),
  /** Cuántos archivos hay que esta persona no puede abrir. */
  archivosReservados: z.number().int(),
  detalles: z.array(
    z.object({
      motivo: z.enum(MOTIVOS_REPORTE),
      detalle: z.string(),
      fecha: z.iso.datetime(),
      copia: z
        .array(
          z.object({
            de: z.string().optional(),
            texto: z.string(),
            fecha: z.string().optional(),
          }),
        )
        .nullable(),
    }),
  ),
  cuenta: z
    .object({
      nombreUsuario: z.string(),
      rol: z.string(),
      creada: z.iso.datetime(),
      esMenor: z.boolean(),
      suspendida: z.boolean(),
      esDelEquipo: z.boolean(),
      medidas: z.array(medidaTomadaSchema),
    })
    .nullable(),
  medida: medidaTomadaSchema.nullable(),
  acciones: z.array(accionRegistradaSchema),
  /** Por qué esta persona no puede decidir el caso, o null si puede. */
  impedimento: z.string().nullable(),
  puedeIndefinida: z.boolean(),
});
export type DetalleCaso = z.infer<typeof detalleCasoSchema>;

// --- Apelaciones ---

export const apelarSchema = soloTokenSchema.extend({ texto: textoLibre(1000) });
export type Apelar = z.infer<typeof apelarSchema>;

/** Lo que ve quien abre el enlace de su correo. */
export const medidaApelableSchema = medidaTomadaSchema
  .pick({
    tipo: true,
    motivo: true,
    explicacion: true,
    fecha: true,
    hasta: true,
  })
  .extend({
    sobre: z.string(),
    estado: z.enum(['disponible', 'enviada', 'aceptada', 'negada']),
    apelarHasta: z.iso.datetime(),
    respuesta: z.string().nullable(),
  });
export type MedidaApelable = z.infer<typeof medidaApelableSchema>;

export const apelacionSchema = medidaTomadaSchema.extend({
  sobre: z.string(),
  autor: z.string(),
  texto: z.string(),
  enviada: z.iso.datetime(),
  casoId: z.uuid().nullable(),
  impedimento: z.string().nullable(),
  /** Quien decide es la misma persona que tomó la medida (no hay nadie más). */
  mismaPersona: z.boolean(),
});
export type Apelacion = z.infer<typeof apelacionSchema>;
export const listaApelacionesSchema = z.array(apelacionSchema);

export const resolverApelacionSchema = z.strictObject({
  acepta: z.boolean(),
  /** Le llega por correo a quien apeló. */
  respuesta: textoLibre(1000),
  nota,
});
export type ResolverApelacion = z.infer<typeof resolverApelacionSchema>;

// --- Verificación de creadores y códigos ---

export const porVerificarSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  nombre: z.string(),
  usuario: z.string(),
  ciudad: z.string(),
  generos: z.array(z.string()),
  roles: z.array(z.enum(ROLES_CREADOR)),
  biografia: z.string(),
  enlaces: z.array(
    z.object({ plataforma: z.enum(PLATAFORMAS), url: urlSeguraSchema }),
  ),
  fotoUrl: urlRecursoSchema,
  verificacion: z.enum(VERIFICACIONES),
  creado: z.iso.datetime(),
  /** Cuándo confirmó que es independiente y dueño de su música. */
  confirmo: z.iso.datetime().nullable(),
  canciones: z.array(
    z.object({ titulo: z.string(), url: z.string(), segundos: z.number() }),
  ),
});
export type PorVerificar = z.infer<typeof porVerificarSchema>;
export const listaPorVerificarSchema = z.array(porVerificarSchema);

export const resolverVerificacionSchema = z.discriminatedUnion('aprueba', [
  z.strictObject({ aprueba: z.literal(true) }),
  z.strictObject({ aprueba: z.literal(false), explicacion: textoLibre(1000) }),
]);
export type ResolverVerificacion = z.infer<typeof resolverVerificacionSchema>;

export const codigoFundadorSchema = z.object({
  id: z.uuid(),
  nota: z.string(),
  creado: z.iso.datetime(),
  venceEn: z.iso.datetime(),
  usadoEn: z.iso.datetime().nullable(),
  usadoPor: z.string().nullable(),
  /** Ya creó su cuenta con el código, pero todavía no su perfil. */
  reservadoPor: z.string().nullable(),
});
export type CodigoFundador = z.infer<typeof codigoFundadorSchema>;
export const listaCodigosSchema = z.array(codigoFundadorSchema);
export const nuevoCodigoSchema = z.strictObject({ nota: lineaLibre(80) });
export type NuevoCodigo = z.infer<typeof nuevoCodigoSchema>;
export const codigoCreadoSchema = z.object({ codigo: z.string() });

// --- Menores: solo consulta ---

export const solicitudMenorSchema = z.object({
  id: z.uuid(),
  nombreUsuario: z.string(),
  edad: z.number().int(),
  parentesco: z.enum(PARENTESCOS),
  /** Tapado: "ma•••@correo.com". Moderar no necesita el correo completo. */
  correoAcudiente: z.string(),
  estado: z.enum(['pendiente', 'vencida', 'negada', 'revocada']),
  venceEn: z.iso.datetime().nullable(),
  borrarEn: z.iso.datetime().nullable(),
});
export type SolicitudMenor = z.infer<typeof solicitudMenorSchema>;
export const listaMenoresSchema = z.array(solicitudMenorSchema);

// --- Equipo ---

export const miembroSchema = z.object({
  id: z.uuid(),
  nombreUsuario: z.string(),
  rol: z.enum(['moderador', 'administrador']),
  dosPasos: z.boolean(),
  soyYo: z.boolean(),
});
export type Miembro = z.infer<typeof miembroSchema>;
export const equipoSchema = z.array(miembroSchema);
const contrasena = z.string().min(1).max(128);
export const nombrarSchema = z.strictObject({
  nombreUsuario: nombreUsuarioSchema,
  contrasena,
});
export type Nombrar = z.infer<typeof nombrarSchema>;
export const soloContrasenaSchema = z.strictObject({ contrasena });
export type SoloContrasena = z.infer<typeof soloContrasenaSchema>;

// --- Verificación en dos pasos ---

export const confirmarDosPasosSchema = z.strictObject({
  codigo: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Escribe los 6 números de tu app.'),
});
export type ConfirmarDosPasos = z.infer<typeof confirmarDosPasosSchema>;
export const inicioDosPasosSchema = z.object({
  /** otpauth://…, para el código QR. */
  uri: z.string(),
  codigos: z.array(z.string()),
});
export type InicioDosPasos = z.infer<typeof inicioDosPasosSchema>;
export const codigosRespaldoSchema = z.object({ codigos: z.array(z.string()) });

// --- Panel general y registro ---

export const paginaRegistroSchema = z.object({
  elementos: z.array(accionRegistradaSchema),
  siguiente: z.number().int().nullable(),
});
export type PaginaRegistro = z.infer<typeof paginaRegistroSchema>;
export const antesDeAccionSchema = z.object({
  antes: z.coerce.number().int().positive().optional(),
});
export type AntesDeAccion = z.infer<typeof antesDeAccionSchema>;

export const panelModeracionSchema = z.object({
  rol: z.enum(['moderador', 'administrador']),
  oyentes: z.number().int(),
  creadores: z.number().int(),
  /** Fallas que contaron los artistas y faltan por resolver. */
  fallas: z.number().int(),
  verificados: z.number().int(),
  casos: z.number().int(),
  urgentes: z.number().int(),
  apelaciones: z.number().int(),
  porVerificar: z.number().int(),
  /** Solo lo ve administración. */
  menores: z.number().int().nullable(),
  actividad: z.array(accionRegistradaSchema),
});
export type PanelModeracion = z.infer<typeof panelModeracionSchema>;
