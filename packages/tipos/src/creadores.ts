import { z } from 'zod';
import { ROLES_ARTISTA, urlRecursoSchema } from './artista.js';
import { slugArtistaSchema } from './slug.js';
import { codigoFundadorTextoSchema, lineaLibre } from './texto.js';

/** Lo que hace quien crea. Una persona puede tener varios. */
export const ROLES_CREADOR = ROLES_ARTISTA;
export type RolCreador = (typeof ROLES_CREADOR)[number];
export const NOMBRES_ROL_CREADOR: Record<RolCreador, string> = {
  artista: 'Artista',
  productor: 'Productor',
  beatmaker: 'Beatmaker',
  dj: 'DJ',
  compositor: 'Compositor',
  ingeniero: 'Mezcla y máster',
};

/** Hasta que moderación lo verifica, nada de lo suyo es público. */
export const VERIFICACIONES = ['pendiente', 'verificado', 'rechazado'] as const;
export type Verificacion = (typeof VERIFICACIONES)[number];

/** Los 40 municipios de Norte de Santander, con los más grandes primero. */
export const CIUDADES = [
  'Cúcuta',
  'Ocaña',
  'Pamplona',
  'Villa del Rosario',
  'Los Patios',
  'Ábrego',
  'Arboledas',
  'Bochalema',
  'Bucarasica',
  'Cáchira',
  'Cácota',
  'Chinácota',
  'Chitagá',
  'Convención',
  'Cucutilla',
  'Durania',
  'El Carmen',
  'El Tarra',
  'El Zulia',
  'Gramalote',
  'Hacarí',
  'Herrán',
  'La Esperanza',
  'La Playa de Belén',
  'Labateca',
  'Lourdes',
  'Mutiscua',
  'Pamplonita',
  'Puerto Santander',
  'Ragonvalia',
  'Salazar de las Palmas',
  'San Calixto',
  'San Cayetano',
  'Santiago',
  'Santo Domingo de Silos',
  'Sardinata',
  'Teorama',
  'Tibú',
  'Toledo',
  'Villa Caro',
] as const;

export const GENEROS = [
  'Afrobeat',
  'Alternativo',
  'Balada',
  'Bolero',
  'Boogaloo',
  'Cantautor',
  'Carranga',
  'Champeta',
  'Cumbia',
  'Dancehall',
  'Electrónica',
  'Folclor',
  'Folk',
  'Fusión',
  'Gospel',
  'Guaracha',
  'Hip hop',
  'House',
  'Indie',
  'Instrumental',
  'Jazz',
  'Lo-fi',
  'Merengue',
  'Metal',
  'Neo soul',
  'Pop',
  'Punk',
  'R&B',
  'Rap',
  'Reggae',
  'Reguetón',
  'Rock',
  'Salsa',
  'Techno',
  'Trap',
  'Tropical',
  'Vallenato',
] as const;

export const generosSchema = z
  .array(z.enum(GENEROS))
  .min(1, 'Elige al menos un género.')
  .max(3, 'Elige máximo 3 géneros.')
  .refine((g) => new Set(g).size === g.length);
export const rolesCreadorSchema = z
  .array(z.enum(ROLES_CREADOR))
  .min(1, 'Elige al menos uno.')
  .max(ROLES_CREADOR.length)
  .refine((r) => new Set(r).size === r.length);

/** Prueba de lo que confirma quien crea. Una versión publicada no se edita nunca. */
export const TEXTOS_CONSENTIMIENTO_CREADOR = {
  '2026-12-28': {
    independiente:
      'Soy un creador independiente: ningún sello es dueño de la música que voy a publicar.',
    derechos:
      'Solo voy a publicar música y fotos que son mías o que tengo permiso para publicar.',
    datos:
      'Acepto que mi perfil de creador (nombre artístico, foto, ciudad y lo que publique) sea público, según la Ley 1581 de 2012 y la política de privacidad.',
  },
} as const;
export type VersionConsentimientoCreador =
  keyof typeof TEXTOS_CONSENTIMIENTO_CREADOR;
export const VERSION_CONSENTIMIENTO_CREADOR: VersionConsentimientoCreador =
  '2026-12-28';

const marcada = z.literal(true, {
  error: 'Marca esta casilla para continuar.',
});

export const solicitudCreadorSchema = z.strictObject({
  nombre: lineaLibre(80),
  /** escena.co/direccion */
  direccion: slugArtistaSchema,
  roles: rolesCreadorSchema,
  ciudad: z.enum(CIUDADES, { error: 'Elige tu ciudad.' }),
  generos: generosSchema,
  independiente: marcada,
  derechos: marcada,
  datos: marcada,
  versionConsentimiento: z.enum(
    Object.keys(TEXTOS_CONSENTIMIENTO_CREADOR) as [
      VersionConsentimientoCreador,
      ...VersionConsentimientoCreador[],
    ],
  ),
  /** Código de fundador: quien trae uno válido queda verificado. */
  codigo: codigoFundadorTextoSchema.optional(),
});
export type SolicitudCreador = z.infer<typeof solicitudCreadorSchema>;

/** ¿Se registró con un código de fundador? Entonces no hay que pedírselo otra vez. */
export const invitacionPropiaSchema = z.object({ invitado: z.boolean() });
export type InvitacionPropia = z.infer<typeof invitacionPropiaSchema>;

/** El perfil de quien crea, tal como lo ve en su estudio. */
export const miEstudioSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  nombre: z.string(),
  roles: z.array(z.enum(ROLES_CREADOR)),
  ciudad: z.string(),
  fotoUrl: urlRecursoSchema,
  colores: z.object({ primario: z.string(), secundario: z.string() }),
  verificacion: z.enum(VERIFICACIONES),
  fundador: z.boolean(),
  /** Moderación lo retiró: solo lo ve su dueño. */
  retirado: z.boolean(),
});
export type MiEstudio = z.infer<typeof miEstudioSchema>;

/** Resultado de buscar con @ a quién acreditar o escribirle. */
export const creadorEncontradoSchema = miEstudioSchema.pick({
  id: true,
  slug: true,
  nombre: true,
  roles: true,
  ciudad: true,
  fotoUrl: true,
  colores: true,
});
export type CreadorEncontrado = z.infer<typeof creadorEncontradoSchema>;
export const creadoresEncontradosSchema = z.array(creadorEncontradoSchema);
export const buscarCreadorSchema = z.object({
  q: z.string().trim().min(2).max(60),
});
export type BuscarCreador = z.infer<typeof buscarCreadorSchema>;
