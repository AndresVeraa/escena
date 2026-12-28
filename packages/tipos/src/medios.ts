import { z } from 'zod';
import { lineaLibre } from './texto.js';

// ---------------------------------------------------------------------------
// Subir archivos desde el estudio
// ---------------------------------------------------------------------------

const MB = 1024 * 1024;
/** Lo que se sube en cada parte. Si se corta la conexión, solo se repite la que iba. */
export const TAMANO_PARTE = 5 * MB;

export const PROPOSITOS_AUDIO = [
  'cancion',
  'set',
  'beat',
  'marca-voz',
  'audio-publicacion',
] as const;
export const PROPOSITOS_MEDIO = [...PROPOSITOS_AUDIO, 'imagen'] as const;
export type PropositoMedio = (typeof PROPOSITOS_MEDIO)[number];

export const TAMANO_MAXIMO: Record<PropositoMedio, number> = {
  cancion: 200 * MB,
  set: 400 * MB,
  beat: 200 * MB,
  'marca-voz': 10 * MB,
  'audio-publicacion': 100 * MB,
  imagen: 15 * MB,
};
export const DURACION_MAXIMA: Record<
  (typeof PROPOSITOS_AUDIO)[number],
  number
> = {
  cancion: 60 * 60,
  set: 3 * 60 * 60,
  beat: 15 * 60,
  'marca-voz': 15,
  'audio-publicacion': 5 * 60,
};

export const nuevoMedioSchema = z
  .strictObject({
    proposito: z.enum(PROPOSITOS_MEDIO),
    /** Nombre del archivo. Solo sirve para proponer el título. */
    nombre: lineaLibre(200),
    tamano: z.number().int().positive(),
  })
  .refine((m) => m.tamano <= TAMANO_MAXIMO[m.proposito], {
    path: ['tamano'],
    message: 'El archivo es muy grande.',
  });
export type NuevoMedio = z.infer<typeof nuevoMedioSchema>;

export const ESTADOS_MEDIO = [
  'subiendo',
  'pendiente',
  'procesando',
  'lista',
  'error',
] as const;
export type EstadoMedio = (typeof ESTADOS_MEDIO)[number];

/** Una subida en curso: qué partes faltan y a dónde se manda cada una. */
export const subidaSchema = z.object({
  id: z.uuid(),
  estado: z.enum(ESTADOS_MEDIO),
  tamano: z.number().int(),
  tamanoParte: z.number().int(),
  totalPartes: z.number().int(),
  faltan: z.array(z.object({ numero: z.number().int(), url: z.string() })),
});
export type Subida = z.infer<typeof subidaSchema>;

/** Cómo va el procesamiento de un archivo suelto (una foto, una nota de voz). */
export const estadoMedioSchema = z.object({
  id: z.uuid(),
  estado: z.enum(ESTADOS_MEDIO),
  error: z.string().nullable(),
  /** Para verlo u oírlo antes de publicarlo. */
  vista: z.string().nullable(),
  duracionSegundos: z.number().nullable(),
  colores: z
    .object({ primario: z.string(), secundario: z.string() })
    .nullable(),
});
export type EstadoDeMedio = z.infer<typeof estadoMedioSchema>;

// ---------------------------------------------------------------------------
// Tonalidad y avisos de la revisión automática
// ---------------------------------------------------------------------------

const NOTAS = [
  'do',
  'do-sostenido',
  're',
  're-sostenido',
  'mi',
  'fa',
  'fa-sostenido',
  'sol',
  'sol-sostenido',
  'la',
  'la-sostenido',
  'si',
] as const;
type Nota = (typeof NOTAS)[number];
export type Tonalidad = `${Nota}-${'mayor' | 'menor'}`;
/** En orden: do mayor, do menor, do♯ mayor… El índice es nota × 2 + (menor ? 1 : 0). */
export const TONALIDADES = NOTAS.flatMap((n) => [
  `${n}-mayor`,
  `${n}-menor`,
]) as [Tonalidad, ...Tonalidad[]];
export function nombreTonalidad(t: Tonalidad): string {
  const partes = t.split('-');
  const modo = partes.pop()!;
  const nota = partes[0]!;
  return `${nota[0]!.toUpperCase()}${nota.slice(1)}${partes[1] ? '♯' : ''} ${modo}`;
}
export const BPM_MINIMO = 40;
export const BPM_MAXIMO = 240;
export const bpmSchema = z
  .number()
  .int()
  .min(BPM_MINIMO, `Entre ${BPM_MINIMO} y ${BPM_MAXIMO}.`)
  .max(BPM_MAXIMO, `Entre ${BPM_MINIMO} y ${BPM_MAXIMO}.`);

/** Solo avisan: nunca impiden publicar. */
export const TIPOS_AVISO_AUDIO = [
  'silencio-inicio',
  'silencio-final',
  'saturado',
  'volumen-bajo',
  'calidad-baja',
] as const;
export const avisoAudioSchema = z.object({
  tipo: z.enum(TIPOS_AVISO_AUDIO),
  /** Cuántos segundos de silencio. */
  segundos: z.number().nonnegative().optional(),
});
export type AvisoAudio = z.infer<typeof avisoAudioSchema>;

// ---------------------------------------------------------------------------
// Contrato entre la API y el worker (rutas /interno). Nunca pasa por el navegador.
// ---------------------------------------------------------------------------

/** Únicos nombres de archivo que el worker puede dejar, con su tipo. */
export const SALIDAS = {
  'alta.m4a': 'audio/mp4',
  'sin-perdida.flac': 'audio/flac',
  'hls-96.mp4': 'audio/mp4',
  'hls-160.mp4': 'audio/mp4',
  'hls-256.mp4': 'audio/mp4',
  'envolvente.json': 'application/json',
  'portada.webp': 'image/webp',
  'imagen.webp': 'image/webp',
} as const;
export type Salida = keyof typeof SALIDAS;
const NOMBRES_SALIDA = Object.keys(SALIDAS) as [Salida, ...Salida[]];

export const opcionesMedioSchema = z.object({
  /** Quitar el silencio del comienzo y del final. */
  recortarSilencio: z.boolean().optional(),
  /** Medio con la marca de voz que se mezcla en la muestra de un beat. */
  marcaVozId: z.uuid().nullable().optional(),
});
export type OpcionesMedio = z.infer<typeof opcionesMedioSchema>;

export const trabajoSchema = z.object({
  id: z.uuid(),
  proposito: z.enum(PROPOSITOS_MEDIO),
  /** Sube con cada intento: un worker que se quedó atrás no puede pisar al nuevo. */
  intento: z.number().int(),
  tamano: z.number().int(),
  opciones: opcionesMedioSchema,
  original: z.string(),
  /** La marca de voz ya procesada, si el beat lleva una. */
  marcaVoz: z.string().nullable(),
  salidas: z.record(z.enum(NOMBRES_SALIDA), z.string()),
});
export type Trabajo = z.infer<typeof trabajoSchema>;

/** Una calidad de HLS dentro de un solo archivo: [duración, tamaño, inicio] por segmento. */
export const calidadHlsSchema = z.object({
  ancho: z.number().int().positive().max(2_000_000),
  cabecera: z.number().int().positive(),
  segmentos: z
    .array(
      z.tuple([
        z.number().positive().max(30),
        z.number().int().positive(),
        z.number().int().nonnegative(),
      ]),
    )
    .min(1)
    .max(3000),
});
export type CalidadHls = z.infer<typeof calidadHlsSchema>;
export const CALIDADES_HLS = ['96', '160', '256'] as const;
export const hlsSchema = z.object({
  '96': calidadHlsSchema,
  '160': calidadHlsSchema,
  '256': calidadHlsSchema,
});
export type Hls = z.infer<typeof hlsSchema>;

const color = z.string().regex(/^#[0-9A-F]{6}$/i);
const coloresSchema = z.object({ primario: color, secundario: color });
export const resultadoAudioSchema = z.object({
  clase: z.literal('audio'),
  duracionSegundos: z
    .number()
    .int()
    .positive()
    .max(3 * 60 * 60 + 60),
  archivos: z.array(z.enum(NOMBRES_SALIDA)).max(NOMBRES_SALIDA.length),
  hls: hlsSchema.nullable(),
  bpm: z.number().int().min(BPM_MINIMO).max(BPM_MAXIMO).nullable(),
  tonalidad: z.enum(TONALIDADES).nullable(),
  avisos: z.array(avisoAudioSchema).max(10),
  /** Forma de onda para dibujar: 120 alturas de 0 a 1. */
  picos: z.array(z.number().min(0).max(1)).max(200),
  /** Lo que traía escrito el archivo. */
  titulo: z.string().max(120).nullable(),
  /** De la portada que venía dentro del archivo. */
  colores: coloresSchema.nullable(),
});
export type ResultadoAudio = z.infer<typeof resultadoAudioSchema>;
export const resultadoImagenSchema = z.object({
  clase: z.literal('imagen'),
  archivos: z.array(z.enum(NOMBRES_SALIDA)).max(1),
  ancho: z.number().int().positive(),
  alto: z.number().int().positive(),
  colores: coloresSchema,
});
export const resultadoMedioSchema = z.discriminatedUnion('clase', [
  resultadoAudioSchema,
  resultadoImagenSchema,
]);
export type ResultadoMedio = z.infer<typeof resultadoMedioSchema>;

/** "Sigo aquí": mientras lo diga, nadie más toma ese trabajo. */
export const latidoTrabajoSchema = z.strictObject({
  intento: z.number().int(),
});
export type LatidoTrabajo = z.infer<typeof latidoTrabajoSchema>;
export const trabajoListoSchema = z.strictObject({
  intento: z.number().int(),
  resultado: resultadoMedioSchema,
});
export type TrabajoListo = z.infer<typeof trabajoListoSchema>;
/** Motivos que ve quien subió el archivo. */
export const FALLOS_MEDIO = {
  formato: 'El archivo no es un formato que podamos usar.',
  vacio: 'El archivo está vacío o no tiene sonido.',
  largo: 'La grabación es más larga de lo permitido.',
  interno: 'No pudimos procesar el archivo. Súbelo otra vez.',
} as const;
export type FalloMedio = keyof typeof FALLOS_MEDIO;
export const trabajoFallidoSchema = z.strictObject({
  intento: z.number().int(),
  motivo: z.enum(Object.keys(FALLOS_MEDIO) as [FalloMedio, ...FalloMedio[]]),
});
export type TrabajoFallido = z.infer<typeof trabajoFallidoSchema>;
