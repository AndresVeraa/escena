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

export const cancionPublicaSchema = z.object({
  id: z.string().min(1).max(64),
  titulo: z.string().min(1).max(120),
  duracionSegundos: z
    .number()
    .int()
    .positive()
    .max(60 * 60),
  audioUrl: urlRecursoSchema,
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
export const lanzamientoPublicoSchema = z
  .object({
    id: z.string().min(1).max(64),
    titulo: z.string().min(1).max(120),
    tipo: z.enum(TIPOS_LANZAMIENTO),
    /** Día de publicación, AAAA-MM-DD. */
    fecha: z.iso.date(),
    portadaUrl: urlRecursoSchema,
    canciones: z.array(cancionPublicaSchema).min(1).max(40),
  })
  .superRefine((l, ctx) => {
    const { min, max } = CANCIONES_POR_TIPO[l.tipo];
    if (l.canciones.length < min || l.canciones.length > max) {
      ctx.addIssue({
        code: 'custom',
        path: ['canciones'],
        message: `Un ${NOMBRES_TIPO_LANZAMIENTO[l.tipo].toLowerCase()} tiene de ${min} a ${max} canciones.`,
      });
    }
  });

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
  z.object({ tipo: z.literal('compartir') }),
]);

/** Lo que cualquiera puede ver del perfil de un artista. Nada privado viaja aquí. */
export const artistaPublicoSchema = z
  .object({
    slug: slugArtistaSchema,
    nombre: z.string().min(1).max(80),
    ciudad: z.string().min(1).max(80),
    generos: z.array(z.string().min(1).max(40)).min(1).max(5),
    biografiaCorta: z.string().max(200),
    biografia: z.string().max(5000),
    fundador: z.boolean(),
    /** Artista ficticio del prototipo: la interfaz lo dice siempre. */
    esEjemplo: z.boolean(),
    fotoUrl: urlRecursoSchema,
    /** Colores del degradado, extraídos de su portada o elegidos a mano. */
    colores: z.object({ primario: colorSchema, secundario: colorSchema }),
    enlaces: z
      .array(
        z.object({ plataforma: z.enum(PLATAFORMAS), url: urlSeguraSchema }),
      )
      .max(PLATAFORMAS.length),
    botonDinamico: botonDinamicoSchema,
    /** Tema del reproductor que eligió el artista (quien escucha puede cambiarlo). */
    tema: z.enum(TEMAS_REPRODUCTOR),
    /** Del más reciente al más antiguo. */
    lanzamientos: z.array(lanzamientoPublicoSchema).max(50),
    fechas: z.array(fechaPublicaSchema).max(50),
  })
  .superRefine((a, ctx) => {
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
