import { z } from 'zod';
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
  portadaUrl: urlRecursoSchema,
  /** La historia detrás de la canción, contada por el artista. */
  historia: z.string().max(5000).nullable(),
  explicito: z.boolean(),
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
export const artistaPublicoSchema = z.object({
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
    .array(z.object({ plataforma: z.enum(PLATAFORMAS), url: urlSeguraSchema }))
    .max(PLATAFORMAS.length),
  botonDinamico: botonDinamicoSchema,
  canciones: z.array(cancionPublicaSchema).max(200),
  fechas: z.array(fechaPublicaSchema).max(50),
});

export type CancionPublica = z.infer<typeof cancionPublicaSchema>;
export type FechaPublica = z.infer<typeof fechaPublicaSchema>;
export type BotonDinamico = z.infer<typeof botonDinamicoSchema>;
export type ArtistaPublico = z.infer<typeof artistaPublicoSchema>;
