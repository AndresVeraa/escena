import { z } from 'zod';
import { TEMAS_REPRODUCTOR } from './reproductor.js';
import { slugArtistaSchema } from './slug.js';

/** Enlace externo: solo https (nada de javascript: ni data:). */
export const urlSeguraSchema = z.url({
  protocol: /^https$/,
  error: 'El enlace debe empezar con https://',
});

/**
 * Archivo de audio o imagen: https (la CDN) o una ruta del propio sitio ("/demo/…").
 * Una ruta que empieza con "//" se rechaza porque el navegador la trata como otro dominio.
 */
export const urlRecursoSchema = z.union([
  urlSeguraSchema,
  z.string().regex(/^\/(?!\/)[a-z0-9/_.-]+$/i, 'Ruta no válida'),
]);

/** Lo que hace quien crea. Una persona puede tener varios roles. */
export const ROLES_ARTISTA = [
  'artista',
  'productor',
  'beatmaker',
  'dj',
  'compositor',
  'ingeniero',
] as const;

const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const PLATAFORMAS = [
  'spotify',
  'youtube',
  'apple-music',
  'soundcloud',
] as const;
export type Plataforma = (typeof PLATAFORMAS)[number];

export const NOMBRES_PLATAFORMAS: Record<Plataforma, string> = {
  spotify: 'Spotify',
  youtube: 'YouTube',
  'apple-music': 'Apple Music',
  soundcloud: 'SoundCloud',
};

/**
 * Por qué una canción o publicación explícita no se entrega completa:
 * "cuenta" = hay que entrar con una cuenta de adulto; "ajuste" = la persona es adulta
 * pero no ha activado "Mostrar contenido explícito". A los menores ni se les menciona.
 */
export const BLOQUEOS = ['cuenta', 'ajuste'] as const;
export type Bloqueo = (typeof BLOQUEOS)[number];

export const cancionPublicaSchema = z.object({
  id: z.string().min(1).max(64),
  /** Nombre corto para la dirección: escena.co/artista/cancion. */
  slug: z.string().min(1).max(80),
  titulo: z.string().min(1).max(120),
  duracionSegundos: z
    .number()
    .int()
    .positive()
    // Una canción llega a una hora; un set, a tres.
    .max(3 * 60 * 60 + 60),
  /** Calidad alta (AAC 256 kbps). null si está bloqueada (ver `bloqueo`). */
  audioUrl: urlRecursoSchema.nullable(),
  /** FLAC, solo si el artista subió WAV o FLAC. */
  sinPerdidaUrl: urlRecursoSchema.nullable(),
  /**
   * Lista HLS con varias calidades: el reproductor baja la calidad solo si la conexión
   * no alcanza. null en las canciones que no pasaron por el procesamiento de audio.
   */
  hlsUrl: urlRecursoSchema.nullable(),
  bloqueo: z.enum(BLOQUEOS).nullable(),
  /** Envolvente del volumen (ver envolventeSchema), para los medidores del casete. */
  envolventeUrl: urlRecursoSchema.nullable(),
  /** La historia detrás de la canción, contada por el artista. */
  historia: z.string().max(5000).nullable(),
  explicito: z.boolean(),
});

export const TIPOS_LANZAMIENTO = ['sencillo', 'ep', 'album'] as const;
export type TipoLanzamiento = (typeof TIPOS_LANZAMIENTO)[number];

export const NOMBRES_TIPO_LANZAMIENTO: Record<TipoLanzamiento, string> = {
  sencillo: 'Sencillo',
  ep: 'EP',
  album: 'Álbum',
};

/**
 * Canciones que admite cada tipo (decidido el 20 de diciembre de 2026). Son límites
 * amplios a propósito, para que entre lo que el artista ya publicó en otras plataformas.
 */
export const CANCIONES_POR_TIPO: Record<
  TipoLanzamiento,
  { min: number; max: number }
> = {
  sencillo: { min: 1, max: 3 },
  ep: { min: 2, max: 7 },
  album: { min: 2, max: 40 },
};

/**
 * Un sencillo, EP o álbum. Cada canción sigue siendo independiente (su propio audio,
 * su historia, se elige y se salta sola); el orden de la lista es el orden del disco.
 */
export const lanzamientoPublicoSchema = z.object({
  id: z.string().min(1).max(64),
  titulo: z.string().min(1).max(120),
  tipo: z.enum(TIPOS_LANZAMIENTO),
  /** Día de publicación, AAAA-MM-DD. */
  fecha: z.iso.date(),
  portadaUrl: urlRecursoSchema,
  /**
   * Aquí no se revisa el mínimo de cada tipo: a un menor le llega el EP sin las
   * canciones explícitas. Al publicar se revisa con `cantidadValida`.
   */
  canciones: z.array(cancionPublicaSchema).min(1).max(40),
});

/** ¿Ese tipo de lanzamiento admite esa cantidad de canciones? */
export function cantidadValida(tipo: TipoLanzamiento, canciones: number) {
  const { min, max } = CANCIONES_POR_TIPO[tipo];
  return canciones >= min && canciones <= max;
}

export const fechaPublicaSchema = z.object({
  id: z.string().min(1).max(64),
  /** Fecha y hora en ISO 8601, con zona horaria (Colombia es -05:00). */
  fecha: z.iso.datetime({ offset: true }),
  lugar: z.string().min(1).max(120),
  ciudad: z.string().min(1).max(80),
  boletasUrl: urlSeguraSchema.nullable(),
});

/** El botón que el artista elige junto a "Seguir". */
export const botonDinamicoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('boletas'), url: urlSeguraSchema }),
  z.object({ tipo: z.literal('merch'), url: urlSeguraSchema }),
  z.object({ tipo: z.literal('contratar'), url: urlSeguraSchema }),
  z.object({ tipo: z.literal('licenciar'), url: urlSeguraSchema }),
  z.object({ tipo: z.literal('compartir') }),
]);

const datosArtistaSchema = z.object({
  id: z.string().min(1).max(64),
  slug: slugArtistaSchema,
  nombre: z.string().min(1).max(80),
  ciudad: z.string().min(1).max(80),
  generos: z.array(z.string().min(1).max(40)).min(1).max(5),
  biografiaCorta: z.string().max(200),
  biografia: z.string().max(5000),
  fundador: z.boolean(),
  roles: z.array(z.enum(ROLES_ARTISTA)).max(ROLES_ARTISTA.length),
  /** Hay que mostrar "Solicitar fecha" (exige sesión). */
  recibeFechas: z.boolean(),
  /** Solo lo ve su dueño: todavía no es público. */
  sinVerificar: z.boolean(),
  /** Artista ficticio del prototipo: la interfaz lo dice siempre. */
  esEjemplo: z.boolean(),
  fotoUrl: urlRecursoSchema,
  /** Colores del degradado, extraídos de su portada o elegidos a mano. */
  colores: z.object({ primario: colorSchema, secundario: colorSchema }),
  enlaces: z
    .array(z.object({ plataforma: z.enum(PLATAFORMAS), url: urlSeguraSchema }))
    .max(PLATAFORMAS.length),
  botonDinamico: botonDinamicoSchema,
  /** Tema del reproductor que eligió el artista (quien escucha puede cambiarlo). */
  tema: z.enum(TEMAS_REPRODUCTOR),
  /** Del más reciente al más antiguo. */
  lanzamientos: z.array(lanzamientoPublicoSchema).max(50),
  fechas: z.array(fechaPublicaSchema).max(50),
});

/** Lo que cualquiera puede ver del perfil de un artista. Nada privado viaja aquí. */
export const artistaPublicoSchema = datosArtistaSchema.superRefine((a, ctx) => {
  // Los ids identifican lanzamientos y canciones dentro del artista: no pueden repetirse.
  const repetido = (ids: string[]) =>
    ids.find((id, i) => ids.indexOf(id) !== i);
  const lanzamiento = repetido(a.lanzamientos.map((l) => l.id));
  if (lanzamiento) {
    ctx.addIssue({
      code: 'custom',
      path: ['lanzamientos'],
      message: `El lanzamiento "${lanzamiento}" está repetido.`,
    });
  }
  const cancion = repetido(
    a.lanzamientos.flatMap((l) => l.canciones.map((c) => c.id)),
  );
  if (cancion) {
    ctx.addIssue({
      code: 'custom',
      path: ['lanzamientos'],
      message: `La canción "${cancion}" está repetida.`,
    });
  }
});

export type CancionPublica = z.infer<typeof cancionPublicaSchema>;
export type LanzamientoPublico = z.infer<typeof lanzamientoPublicoSchema>;
export type FechaPublica = z.infer<typeof fechaPublicaSchema>;
export type BotonDinamico = z.infer<typeof botonDinamicoSchema>;
export type ArtistaPublico = z.infer<typeof artistaPublicoSchema>;

// ---------------------------------------------------------------------------
// Resúmenes y canciones sueltas (feed, búsqueda, colección y playlists)
// ---------------------------------------------------------------------------

/** Lo que se ve de un artista en una lista. */
export const resumenArtistaSchema = datosArtistaSchema.pick({
  id: true,
  slug: true,
  nombre: true,
  ciudad: true,
  generos: true,
  roles: true,
  fundador: true,
  esEjemplo: true,
  fotoUrl: true,
  colores: true,
});
export type ResumenArtista = z.infer<typeof resumenArtistaSchema>;

/**
 * Una canción con todo lo que el reproductor necesita para dibujarla aunque suene
 * fuera del perfil: su lanzamiento completo (el disco) y su artista.
 */
export const cancionConContextoSchema = cancionPublicaSchema.extend({
  portadaUrl: urlRecursoSchema,
  lanzamiento: lanzamientoPublicoSchema
    .pick({ id: true, titulo: true, tipo: true, portadaUrl: true })
    .extend({
      /** Todas las canciones del lanzamiento, en orden, aunque la cola solo traiga algunas. */
      pistas: z
        .array(
          z.object({
            id: z.string().min(1).max(64),
            duracionSegundos: z.number().int().positive(),
          }),
        )
        .min(1)
        .max(40),
    }),
  artista: resumenArtistaSchema.extend({
    tema: z.enum(TEMAS_REPRODUCTOR),
    biografiaCorta: z.string().max(200),
    /** Para la tarjeta "Próxima fecha" del reproductor grande. */
    proximaFecha: fechaPublicaSchema.nullable(),
  }),
  /**
   * Si es el audio de una publicación (nota de voz, demo) y no una canción del
   * catálogo: no se puede guardar ni agregar a una playlist.
   */
  publicacionId: z.string().nullable(),
});
export type CancionConContexto = z.infer<typeof cancionConContextoSchema>;

/** Direcciones de audio nuevas, cuando las firmadas ya vencieron. */
export const audioFrescoSchema = cancionPublicaSchema.pick({
  audioUrl: true,
  sinPerdidaUrl: true,
  hlsUrl: true,
});
export type AudioFresco = z.infer<typeof audioFrescoSchema>;

export const TIPOS_CREDITO = [
  'produccion',
  'beat',
  'composicion',
  'mezcla',
  'master',
  'colaboracion',
  'voces',
  'remix',
  'edit',
] as const;
export type TipoCredito = (typeof TIPOS_CREDITO)[number];
export const NOMBRES_CREDITO: Record<TipoCredito, string> = {
  produccion: 'Producción',
  beat: 'Beat / Base',
  composicion: 'Composición y letra',
  mezcla: 'Mezcla',
  master: 'Máster',
  colaboracion: 'Colaboración',
  voces: 'Coros y voces adicionales',
  remix: 'Remix',
  edit: 'Edit',
};

export const creditoSchema = z.object({
  tipo: z.enum(TIPOS_CREDITO),
  nombre: z.string().min(1).max(80),
  /** Solo cuando la persona acreditada confirmó y tiene perfil. */
  artistaSlug: z.string().nullable(),
  pendiente: z.boolean(),
});
export type Credito = z.infer<typeof creditoSchema>;

/** Página de una canción: escena.co/artista/cancion. */
export const paginaCancionSchema = z.object({
  cancion: cancionConContextoSchema,
  fecha: z.iso.date(),
  enlaces: datosArtistaSchema.shape.enlaces,
  creditos: z.array(creditoSchema).max(40),
});
export type PaginaCancion = z.infer<typeof paginaCancionSchema>;

export const explorarSchema = z.object({
  /** Lugares y géneros con al menos un artista, para los filtros. */
  ciudades: z.array(z.string()).max(100),
  generos: z.array(z.string()).max(100),
  total: z.number().int(),
  artistas: z.array(resumenArtistaSchema).max(60),
  /** Lanzamientos recientes: la primera canción de cada uno, lista para sonar. */
  nuevos: z.array(cancionConContextoSchema).max(12),
});
export type Explorar = z.infer<typeof explorarSchema>;

export const filtrosExplorarSchema = z.object({
  ciudad: z.string().trim().min(1).max(80).optional(),
  genero: z.string().trim().min(1).max(40).optional(),
});
export type FiltrosExplorar = z.infer<typeof filtrosExplorarSchema>;
