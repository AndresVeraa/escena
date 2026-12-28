import { z } from 'zod';
import {
  cancionConContextoSchema,
  PLATAFORMAS,
  urlRecursoSchema,
  urlSeguraSchema,
} from './artista.js';
import { CIUDADES, creadorEncontradoSchema, GENEROS } from './creadores.js';
import {
  BPM_MAXIMO,
  BPM_MINIMO,
  bpmSchema,
  ESTADOS_MEDIO,
  TONALIDADES,
} from './medios.js';
import { derechosSchema } from './musica.js';
import { kitPrensaSchema } from './perfil.js';
import { lineaLibre, textoLibre, textoOpcional } from './texto.js';

// ---------------------------------------------------------------------------
// Beats
// ---------------------------------------------------------------------------

export const AMBIENTES = [
  'oscuro',
  'calido',
  'relajado',
  'agresivo',
  'melancolico',
] as const;
export type Ambiente = (typeof AMBIENTES)[number];
export const NOMBRES_AMBIENTE: Record<Ambiente, string> = {
  oscuro: 'Oscuro y pesado',
  calido: 'Cálido y bailable',
  relajado: 'Relajado, lo-fi',
  agresivo: 'Agresivo y enérgico',
  melancolico: 'Melancólico',
};

export const beatSchema = z.object({
  id: z.uuid(),
  titulo: z.string(),
  bpm: z.number().int().nullable(),
  tonalidad: z.enum(TONALIDADES).nullable(),
  genero: z.string().nullable(),
  ambiente: z.enum(AMBIENTES).nullable(),
  duracionSegundos: z.number().int(),
  /** La muestra, con la marca de voz si el productor tiene una. */
  audioUrl: urlRecursoSchema.nullable(),
  protegida: z.boolean(),
  picos: z.array(z.number()),
  /** A dónde se negocia: la tienda del productor. null: se le escribe por Escena. */
  licenciarUrl: urlSeguraSchema.nullable(),
  creador: creadorEncontradoSchema,
  mio: z.boolean(),
});
export type Beat = z.infer<typeof beatSchema>;
export const paginaBeatsSchema = z.object({
  elementos: z.array(beatSchema),
  total: z.number().int(),
  /** Página siguiente, o null si no hay más. */
  siguiente: z.number().int().nullable(),
});
export type PaginaBeats = z.infer<typeof paginaBeatsSchema>;

const numeroEnRuta = z.coerce.number().int();
export const filtrosBeatsSchema = z.object({
  genero: z.enum(GENEROS).optional(),
  ambiente: z.enum(AMBIENTES).optional(),
  tonalidad: z.enum(TONALIDADES).optional(),
  bpmMinimo: numeroEnRuta.min(BPM_MINIMO).max(BPM_MAXIMO).optional(),
  bpmMaximo: numeroEnRuta.min(BPM_MINIMO).max(BPM_MAXIMO).optional(),
  q: z.string().trim().min(2).max(60).optional(),
  creador: z.uuid().optional(),
  pagina: numeroEnRuta.min(1).max(500).default(1),
});
export type FiltrosBeats = z.infer<typeof filtrosBeatsSchema>;

/** Un beat propio, tal como lo ve su productor. */
export const beatPropioSchema = beatSchema.extend({
  estado: z.enum(ESTADOS_MEDIO),
  error: z.string().nullable(),
  retirado: z.boolean(),
  publicado: z.boolean(),
});
export type BeatPropio = z.infer<typeof beatPropioSchema>;
export const beatsPropiosSchema = z.array(beatPropioSchema);

export const crearBeatSchema = z.strictObject({ medioId: z.uuid() });
export type CrearBeat = z.infer<typeof crearBeatSchema>;
export const editarBeatSchema = z
  .strictObject({
    titulo: lineaLibre(120).optional(),
    bpm: bpmSchema.nullable().optional(),
    tonalidad: z.enum(TONALIDADES).nullable().optional(),
    genero: z.enum(GENEROS).nullable().optional(),
    ambiente: z.enum(AMBIENTES).nullable().optional(),
    licenciarUrl: urlSeguraSchema.max(500).nullable().optional(),
  })
  .refine((c) => Object.keys(c).length > 0);
export type EditarBeat = z.infer<typeof editarBeatSchema>;
export const publicarBeatSchema = z.strictObject(derechosSchema);
export type PublicarBeat = z.infer<typeof publicarBeatSchema>;

// ---------------------------------------------------------------------------
// Sets de DJ: con música propia (o permiso), o como enlace a donde ya está
// ---------------------------------------------------------------------------

/** Prueba de lo que confirma el DJ. No se edita: se agrega otra versión. */
export const TEXTOS_DERECHOS_SET = {
  '2026-12-28':
    'Todas las canciones de este set son mías, o tengo permiso escrito de cada dueño para publicarlas en Escena.',
} as const;
export type VersionDerechosSet = keyof typeof TEXTOS_DERECHOS_SET;
export const VERSION_DERECHOS_SET: VersionDerechosSet = '2026-12-28';

const pistaSetSchema = z.strictObject({
  /** Segundo del set en el que empieza. */
  desde: z
    .number()
    .int()
    .min(0)
    .max(3 * 60 * 60),
  titulo: lineaLibre(120),
  artista: lineaLibre(80),
});
export type PistaSet = z.infer<typeof pistaSetSchema>;

/** Dónde puede estar un set que Escena no aloja. */
const urlSetSchema = z.url({
  protocol: /^https$/,
  hostname:
    /^((www|m|on)\.)?(mixcloud\.com|soundcloud\.com|youtube\.com)$|^youtu\.be$/,
  error: 'Pega un enlace de Mixcloud, SoundCloud o YouTube.',
});
export const nuevoSetSchema = z.discriminatedUnion('clase', [
  z.strictObject({
    clase: z.literal('propio'),
    titulo: lineaLibre(120),
    medioId: z.uuid(),
    pistas: z
      .array(pistaSetSchema)
      .min(1, 'Escribe la lista de canciones del set.')
      .max(80)
      .refine(
        (p) => p.every((x, i) => i === 0 || x.desde > p[i - 1]!.desde),
        'Ordena las canciones por minuto.',
      ),
    derechos: z.literal(true, {
      error: 'Confirma que tienes los derechos de todas las canciones.',
    }),
    versionDerechos: z.enum(
      Object.keys(TEXTOS_DERECHOS_SET) as [
        VersionDerechosSet,
        ...VersionDerechosSet[],
      ],
    ),
  }),
  z.strictObject({
    clase: z.literal('enlace'),
    titulo: lineaLibre(120),
    enlace: urlSetSchema,
  }),
]);
export type NuevoSet = z.infer<typeof nuevoSetSchema>;

export const setSchema = z.object({
  id: z.uuid(),
  titulo: z.string(),
  creado: z.iso.datetime(),
  enlace: urlSeguraSchema.nullable(),
  audio: cancionConContextoSchema.nullable(),
  picos: z.array(z.number()),
  pistas: z.array(
    z.object({ desde: z.number(), titulo: z.string(), artista: z.string() }),
  ),
  estado: z.enum(ESTADOS_MEDIO),
  error: z.string().nullable(),
});
export type SetDj = z.infer<typeof setSchema>;
export const setsSchema = z.array(setSchema);

// ---------------------------------------------------------------------------
// Perfil de un creador visto por otro
// ---------------------------------------------------------------------------

export const perfilParaCreadoresSchema = z.object({
  creador: creadorEncontradoSchema,
  recibeFechas: z.boolean(),
  kit: kitPrensaSchema,
  /** Quien mira le puede escribir ahora mismo. */
  mio: z.boolean(),
});
export type PerfilParaCreadores = z.infer<typeof perfilParaCreadoresSchema>;

// ---------------------------------------------------------------------------
// Publicaciones
// ---------------------------------------------------------------------------

export const nuevaPublicacionSchema = z
  .strictObject({
    texto: textoOpcional(2000).default(''),
    fotoId: z.uuid().optional(),
    /** Qué se ve en la foto, para quien usa lector de pantalla. */
    fotoDescripcion: lineaLibre(250).optional(),
    audioId: z.uuid().optional(),
    audioTitulo: lineaLibre(120).optional(),
    /** Canción propia ya publicada. */
    cancionId: z.uuid().optional(),
    exclusiva: z.boolean().default(false),
    explicita: z.boolean().default(false),
  })
  .refine((p) => p.texto || p.fotoId || p.audioId || p.cancionId, {
    path: ['texto'],
    message: 'Escribe algo o agrega una foto o un audio.',
  })
  .refine((p) => !(p.audioId && p.cancionId), {
    path: ['cancionId'],
    message: 'Elige un audio o una canción, no los dos.',
  })
  .refine((p) => !p.fotoId || p.fotoDescripcion, {
    path: ['fotoDescripcion'],
    message: 'Describe la foto en pocas palabras.',
  });
export type NuevaPublicacion = z.infer<typeof nuevaPublicacionSchema>;

// ---------------------------------------------------------------------------
// Agenda
// ---------------------------------------------------------------------------

const cuando = z.iso.datetime({
  offset: true,
  error: 'Elige el día y la hora.',
});
export const nuevaFechaSchema = z.strictObject({
  fecha: cuando,
  lugar: lineaLibre(120),
  ciudad: lineaLibre(80),
  boletasUrl: urlSeguraSchema.max(500).nullable().default(null),
  nota: textoOpcional(1000).default(''),
  confirmada: z.boolean().default(false),
});
export type NuevaFecha = z.infer<typeof nuevaFechaSchema>;
export const editarFechaSchema = z
  .strictObject({
    fecha: cuando.optional(),
    lugar: lineaLibre(120).optional(),
    ciudad: lineaLibre(80).optional(),
    boletasUrl: urlSeguraSchema.max(500).nullable().optional(),
    nota: textoOpcional(1000).optional(),
    confirmada: z.boolean().optional(),
  })
  .refine((c) => Object.keys(c).length > 0);
export type EditarFecha = z.infer<typeof editarFechaSchema>;
export const fechaAgendaSchema = z.object({
  id: z.uuid(),
  fecha: z.iso.datetime({ offset: true }),
  lugar: z.string(),
  ciudad: z.string(),
  boletasUrl: urlSeguraSchema.nullable(),
  nota: z.string(),
  confirmada: z.boolean(),
});
export type FechaAgenda = z.infer<typeof fechaAgendaSchema>;

export const TIPOS_EVENTO = [
  'bar',
  'concierto',
  'festival',
  'privado',
  'otro',
] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];
export const NOMBRES_EVENTO: Record<TipoEvento, string> = {
  bar: 'Bar o discoteca',
  concierto: 'Concierto',
  festival: 'Festival',
  privado: 'Evento privado',
  otro: 'Otro',
};
export const nuevaSolicitudFechaSchema = z.strictObject({
  artistaId: z.uuid(),
  tipo: z.enum(TIPOS_EVENTO, { error: 'Elige el tipo de evento.' }),
  fecha: cuando,
  lugar: lineaLibre(120),
  ciudad: z.enum(CIUDADES, { error: 'Elige la ciudad.' }),
  mensaje: textoLibre(1000),
  /** Quien la envía acepta que su correo le llegue al artista. */
  acepta: z.literal(true, { error: 'Marca esta casilla para continuar.' }),
});
export type NuevaSolicitudFecha = z.infer<typeof nuevaSolicitudFechaSchema>;
export const solicitudFechaSchema = z.object({
  id: z.uuid(),
  tipo: z.enum(TIPOS_EVENTO),
  fecha: z.iso.datetime({ offset: true }),
  lugar: z.string(),
  ciudad: z.string(),
  mensaje: z.string(),
  de: z.string(),
  correo: z.string(),
  estado: z.enum(['pendiente', 'aceptada', 'rechazada']),
  creada: z.iso.datetime(),
});
export type SolicitudFecha = z.infer<typeof solicitudFechaSchema>;
export const agendaSchema = z.object({
  fechas: z.array(fechaAgendaSchema),
  solicitudes: z.array(solicitudFechaSchema),
  recibeFechas: z.boolean(),
});
export type Agenda = z.infer<typeof agendaSchema>;
export const responderSolicitudSchema = z.strictObject({
  acepta: z.boolean(),
});
export type ResponderSolicitud = z.infer<typeof responderSolicitudSchema>;

// ---------------------------------------------------------------------------
// Mensajes entre creadores
// ---------------------------------------------------------------------------

export const MENSAJE_MAXIMO = 2000;
/** Solicitudes nuevas al día, y con la cuenta nueva o sin verificar. */
export const SOLICITUDES_AL_DIA = 20;
export const SOLICITUDES_AL_DIA_NUEVAS = 5;
/** Hasta estos días una cuenta es "nueva". */
export const DIAS_CUENTA_NUEVA = 7;

export const textoMensajeSchema = z.strictObject({
  texto: textoLibre(MENSAJE_MAXIMO),
});
export type TextoMensaje = z.infer<typeof textoMensajeSchema>;
export const nuevaConversacionSchema = textoMensajeSchema.extend({
  /** Perfil del creador al que se le escribe. */
  artistaId: z.uuid(),
});
export type NuevaConversacion = z.infer<typeof nuevaConversacionSchema>;

export const resumenConversacionSchema = z.object({
  id: z.uuid(),
  con: creadorEncontradoSchema,
  ultimo: z.object({
    texto: z.string(),
    fecha: z.iso.datetime(),
    mio: z.boolean(),
  }),
  sinLeer: z.boolean(),
  /**
   * "enviada": espera respuesta; quien la mandó no puede escribir más ni sabe si la
   * leyeron, la eliminaron o lo bloquearon. "recibida": quien mira decide.
   */
  estado: z.enum(['abierta', 'enviada', 'recibida']),
});
export type ResumenConversacion = z.infer<typeof resumenConversacionSchema>;
export const bandejaSchema = z.object({
  mensajes: z.array(resumenConversacionSchema),
  solicitudes: z.array(resumenConversacionSchema),
  recibirSolicitudes: z.boolean(),
  bloqueados: z.array(creadorEncontradoSchema),
});
export type Bandeja = z.infer<typeof bandejaSchema>;
export const mensajeSchema = z.object({
  id: z.uuid(),
  texto: z.string(),
  fecha: z.iso.datetime(),
  mio: z.boolean(),
});
export type Mensaje = z.infer<typeof mensajeSchema>;
export const conversacionSchema = resumenConversacionSchema
  .omit({ ultimo: true, sinLeer: true })
  .extend({
    /** Del más viejo al más nuevo. */
    mensajes: z.array(mensajeSchema),
    /** Para pedir los anteriores. */
    antes: z.string().nullable(),
  });
export type Conversacion = z.infer<typeof conversacionSchema>;
/** Al escribirle a alguien: si ya había conversación, su id. */
export const conversacionConSchema = z.object({
  id: z.uuid().nullable(),
  /** false: el primer mensaje llega como solicitud. */
  directo: z.boolean(),
  con: creadorEncontradoSchema,
});
export type ConversacionCon = z.infer<typeof conversacionConSchema>;
export const ajustesMensajesSchema = z.strictObject({
  recibirSolicitudes: z.boolean(),
});
export type AjustesMensajes = z.infer<typeof ajustesMensajesSchema>;
export const conIdSchema = z.object({ id: z.uuid() });

// ---------------------------------------------------------------------------
// Estadísticas e inicio
// ---------------------------------------------------------------------------

export const PERIODOS = ['7', '30', 'todo'] as const;
export type Periodo = (typeof PERIODOS)[number];
export const periodoSchema = z.object({
  periodo: z.enum(PERIODOS).default('7'),
});
export type ConPeriodo = z.infer<typeof periodoSchema>;

/** Una cifra y la del periodo anterior del mismo largo (null si no aplica). */
const cifraSchema = z.object({
  valor: z.number().int(),
  anterior: z.number().int().nullable(),
});
export type Cifra = z.infer<typeof cifraSchema>;
const resumenEstadisticasSchema = z.object({
  escuchas: cifraSchema,
  seguidoresNuevos: cifraSchema,
  visitas: cifraSchema,
  clics: cifraSchema,
  seguidores: z.number().int(),
});
export type ResumenEstadisticas = z.infer<typeof resumenEstadisticasSchema>;
export const estadisticasSchema = resumenEstadisticasSchema.extend({
  /** Escuchas por día (o por mes, en "todo el tiempo"), del más viejo al más nuevo. */
  serie: z.array(z.object({ desde: z.iso.date(), escuchas: z.number().int() })),
  porMes: z.boolean(),
  canciones: z.array(
    z.object({
      id: z.uuid(),
      titulo: z.string(),
      portadaUrl: urlRecursoSchema,
      escuchas: z.number().int(),
    }),
  ),
  plataformas: z.array(
    z.object({ plataforma: z.enum(PLATAFORMAS), clics: z.number().int() }),
  ),
});
export type Estadisticas = z.infer<typeof estadisticasSchema>;

export const pendienteSchema = z.object({
  tipo: z.enum(['credito', 'fecha', 'mensajes', 'borrador', 'perfil']),
  titulo: z.string(),
  detalle: z.string(),
  ruta: z.string().regex(/^\/estudio[\w\-/]*$/),
  accion: z.string(),
});
export type Pendiente = z.infer<typeof pendienteSchema>;
export const inicioEstudioSchema = z.object({
  semana: resumenEstadisticasSchema,
  pendientes: z.array(pendienteSchema),
});
export type InicioEstudio = z.infer<typeof inicioEstudioSchema>;

/** Lo que cuenta la web cuando alguien escucha, visita o sale hacia una plataforma. */
export const clicPlataformaSchema = z.strictObject({
  plataforma: z.enum(PLATAFORMAS),
});
export type ClicPlataforma = z.infer<typeof clicPlataformaSchema>;

/** Lo que el perfil público muestra de productores y DJs. */
export const extrasPerfilSchema = z.object({
  /** Canciones de otros en las que confirmó su crédito. */
  producciones: z.array(cancionConContextoSchema),
  sets: setsSchema,
});
export type ExtrasPerfil = z.infer<typeof extrasPerfilSchema>;
