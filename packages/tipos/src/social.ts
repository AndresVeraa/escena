import { z } from 'zod';
import {
  BLOQUEOS,
  cancionConContextoSchema,
  fechaPublicaSchema,
  resumenArtistaSchema,
  urlRecursoSchema,
} from './artista.js';

// ---------------------------------------------------------------------------
// Publicaciones, comentarios y reacciones
// ---------------------------------------------------------------------------

export const COMENTARIO_MAXIMO = 500;

/** Texto escrito por una persona: sin espacios sobrantes ni caracteres invisibles. */
const textoLibre = (maximo: number) =>
  z
    .string()
    .transform((t) =>
      t
        // Controles y marcas que cambian la dirección del texto (sirven para engañar).
        // eslint-disable-next-line no-control-regex
        .replace(
          /[\u0000-\u0009\u000B-\u001F\u007F\u200B\u202A-\u202E\u2066-\u2069]/g,
          ' ',
        )
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
    )
    .pipe(
      z
        .string()
        .min(1, 'Completa este campo.')
        .max(maximo, `Usa máximo ${maximo} caracteres.`),
    );

export const publicacionSchema = z.object({
  id: z.uuid(),
  artista: resumenArtistaSchema,
  fecha: z.iso.datetime(),
  texto: z.string().max(2000),
  foto: z.object({ url: urlRecursoSchema, descripcion: z.string() }).nullable(),
  /** Una canción del catálogo o un audio propio de la publicación (nota de voz, demo). */
  audio: cancionConContextoSchema.nullable(),
  /** Pensada para el círculo: lleva el aviso "Gratis durante el lanzamiento". */
  exclusiva: z.boolean(),
  explicita: z.boolean(),
  /** Con bloqueo, el texto llega vacío y sin foto ni audio. */
  bloqueo: z.enum(BLOQUEOS).nullable(),
  comentarios: z.number().int(),
  reacciones: z.number().int(),
  /** ¿Quien mira ya reaccionó? */
  miReaccion: z.boolean(),
});
export type Publicacion = z.infer<typeof publicacionSchema>;

/** Una página de una lista larga. `siguiente` se manda como ?antes= para pedir la próxima. */
const pagina = <T extends z.ZodType>(elemento: T) =>
  z.object({ elementos: z.array(elemento), siguiente: z.string().nullable() });

export const paginaPublicacionesSchema = pagina(publicacionSchema);
export type PaginaPublicaciones = z.infer<typeof paginaPublicacionesSchema>;

const comentarioBaseSchema = z.object({
  id: z.uuid(),
  texto: z.string(),
  fecha: z.iso.datetime(),
  autor: z.object({
    nombre: z.string(),
    /** true si lo escribió el artista de la publicación: lleva la marca "Artista". */
    esArtista: z.boolean(),
  }),
  reacciones: z.number().int(),
  miReaccion: z.boolean(),
  /** ¿Lo escribió quien mira? Puede borrarlo. */
  mio: z.boolean(),
});
export const comentarioSchema = comentarioBaseSchema.extend({
  respuestas: z.array(comentarioBaseSchema),
});
export type ComentarioBase = z.infer<typeof comentarioBaseSchema>;
export type Comentario = z.infer<typeof comentarioSchema>;
export const paginaComentariosSchema = pagina(comentarioSchema);
export type PaginaComentarios = z.infer<typeof paginaComentariosSchema>;

export const nuevoComentarioSchema = z.strictObject({
  texto: textoLibre(COMENTARIO_MAXIMO),
  /** Comentario al que responde (solo hay un nivel de respuestas). */
  respuestaA: z.uuid().optional(),
});
export type NuevoComentario = z.infer<typeof nuevoComentarioSchema>;

/** Lo que el perfil de un artista muestra de su comunidad. */
export const comunidadArtistaSchema = z.object({
  seguidores: z.number().int(),
  publicaciones: paginaPublicacionesSchema,
});
export type ComunidadArtista = z.infer<typeof comunidadArtistaSchema>;

/** Cursor de las listas: fecha e id del último elemento recibido. */
export const cursorSchema = z.object({
  antes: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T[\d:.]{8,15}Z_[0-9a-f-]{36}$/)
    .optional(),
});
export type Cursor = z.infer<typeof cursorSchema>;

export const idSchema = z.object({ id: z.uuid() });
export type ConId = z.infer<typeof idSchema>;

// ---------------------------------------------------------------------------
// Notificaciones (solo dentro de la web)
// ---------------------------------------------------------------------------

export const TIPOS_NOTIFICACION = [
  /** Un artista que sigues publicó algo. */
  'publicacion',
  /** Un artista que sigues sacó música. */
  'lanzamiento',
  /** Un artista que sigues anunció una fecha. */
  'fecha',
  /** Alguien respondió a tu comentario. */
  'respuesta',
  /** Comentaron tu publicación (para artistas). */
  'comentario',
] as const;
export type TipoNotificacion = (typeof TIPOS_NOTIFICACION)[number];

export const notificacionSchema = z.object({
  id: z.uuid(),
  tipo: z.enum(TIPOS_NOTIFICACION),
  /** Quién lo hizo: el nombre del artista o el nombre de usuario. */
  quien: z.string(),
  /** Título de la canción, lugar de la fecha o comienzo del comentario. */
  detalle: z.string().nullable(),
  /** Página de Escena a la que lleva. */
  ruta: z.string().regex(/^\/(?!\/)[\w\-/]*$/),
  fecha: z.iso.datetime(),
  leida: z.boolean(),
});
export type Notificacion = z.infer<typeof notificacionSchema>;
export const paginaNotificacionesSchema = pagina(notificacionSchema);
export type PaginaNotificaciones = z.infer<typeof paginaNotificacionesSchema>;
export const sinLeerSchema = z.object({ sinLeer: z.number().int() });

// ---------------------------------------------------------------------------
// Mi colección y playlists
// ---------------------------------------------------------------------------

/** Tope de artistas seguidos y de canciones guardadas por cuenta. */
export const MAXIMO_MARCAS = 2000;
export const MAXIMO_PLAYLISTS = 100;
export const MAXIMO_CANCIONES_PLAYLIST = 200;

/** Ids de lo que la persona sigue y guardó, para pintar los botones en toda la web. */
export const marcasSchema = z.object({
  artistas: z.array(z.string()),
  canciones: z.array(z.string()),
});
export type Marcas = z.infer<typeof marcasSchema>;

export const listaCancionesSchema = z.array(cancionConContextoSchema);
export const listaArtistasSchema = z.array(resumenArtistaSchema);

const nombrePlaylist = textoLibre(60);
const descripcionPlaylist = z.union([z.literal(''), textoLibre(300)]);

export const crearPlaylistSchema = z.strictObject({
  nombre: nombrePlaylist,
  descripcion: descripcionPlaylist.default(''),
  publica: z.boolean().default(false),
  /** Primera canción, cuando se crea desde "Agregar a playlist". */
  cancionId: z.uuid().optional(),
});
export type CrearPlaylist = z.infer<typeof crearPlaylistSchema>;

export const editarPlaylistSchema = z
  .strictObject({
    nombre: nombrePlaylist.optional(),
    descripcion: descripcionPlaylist.optional(),
    publica: z.boolean().optional(),
  })
  .refine((c) => Object.keys(c).length > 0);
export type EditarPlaylist = z.infer<typeof editarPlaylistSchema>;

export const agregarCancionSchema = z.strictObject({ cancionId: z.uuid() });
export type AgregarCancion = z.infer<typeof agregarCancionSchema>;

export const ordenPlaylistSchema = z.strictObject({
  canciones: z
    .array(z.uuid())
    .min(1)
    .max(MAXIMO_CANCIONES_PLAYLIST)
    .refine((ids) => new Set(ids).size === ids.length),
});
export type OrdenPlaylist = z.infer<typeof ordenPlaylistSchema>;

export const resumenPlaylistSchema = z.object({
  id: z.uuid(),
  nombre: z.string(),
  publica: z.boolean(),
  /** Nombre de usuario de quien la hizo. */
  autor: z.string(),
  cantidad: z.number().int(),
  /** Hasta 4 portadas distintas, para armar la carátula. */
  portadas: z.array(urlRecursoSchema).max(4),
});
export type ResumenPlaylist = z.infer<typeof resumenPlaylistSchema>;
export const listaPlaylistsSchema = z.array(resumenPlaylistSchema);

export const playlistSchema = resumenPlaylistSchema.extend({
  descripcion: z.string(),
  mia: z.boolean(),
  canciones: listaCancionesSchema,
});
export type Playlist = z.infer<typeof playlistSchema>;

// ---------------------------------------------------------------------------
// Búsqueda
// ---------------------------------------------------------------------------

export const BUSQUEDA_MINIMA = 2;
export const buscarSchema = z.object({
  q: z.string().trim().min(BUSQUEDA_MINIMA).max(80),
});
export type Buscar = z.infer<typeof buscarSchema>;

export const resultadosSchema = z.object({
  artistas: listaArtistasSchema,
  canciones: listaCancionesSchema,
  playlists: listaPlaylistsSchema,
  /** "¿Quisiste decir…?": solo cuando nada coincide tal como se escribió. */
  sugerencia: z.string().nullable(),
});
export type Resultados = z.infer<typeof resultadosSchema>;

// ---------------------------------------------------------------------------
// Reportes
// ---------------------------------------------------------------------------

export const TIPOS_REPORTABLES = [
  'publicacion',
  'comentario',
  'cancion',
  'playlist',
  'artista',
] as const;
export type TipoReportable = (typeof TIPOS_REPORTABLES)[number];

export const MOTIVOS_REPORTE = [
  'acoso',
  'odio',
  'menores',
  'derechos',
  'explicito',
  'suplantacion',
  'otro',
] as const;
export type MotivoReporte = (typeof MOTIVOS_REPORTE)[number];
export const NOMBRES_MOTIVO: Record<MotivoReporte, string> = {
  acoso: 'Acoso o amenazas',
  odio: 'Odio contra un grupo de personas',
  menores: 'Contenido sexual con menores',
  derechos: 'Usa música o fotos de otra persona',
  explicito: 'Es explícito y no está marcado',
  suplantacion: 'Se hace pasar por otra persona',
  otro: 'Otro motivo',
};

export const nuevoReporteSchema = z.strictObject({
  tipo: z.enum(TIPOS_REPORTABLES),
  id: z.uuid(),
  motivo: z.enum(MOTIVOS_REPORTE, { error: 'Elige un motivo.' }),
  detalle: z.union([z.literal(''), textoLibre(500)]).default(''),
});
export type NuevoReporte = z.infer<typeof nuevoReporteSchema>;

/** Próximos conciertos de los artistas que la persona sigue. */
export const fechasSeguidosSchema = z.array(
  fechaPublicaSchema.extend({ artista: resumenArtistaSchema }),
);
export type FechasSeguidos = z.infer<typeof fechasSeguidosSchema>;
