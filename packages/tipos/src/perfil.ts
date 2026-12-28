import { z } from 'zod';
import {
  botonDinamicoSchema,
  PLATAFORMAS,
  urlRecursoSchema,
  urlSeguraSchema,
} from './artista.js';
import {
  CIUDADES,
  generosSchema,
  miEstudioSchema,
  rolesCreadorSchema,
} from './creadores.js';
import { correoSchema } from './lista-espera.js';
import { BPM_MAXIMO, BPM_MINIMO } from './medios.js';
import { TEMAS_REPRODUCTOR } from './reproductor.js';
import { lineaLibre, textoOpcional } from './texto.js';

export const MAXIMO_FOTOS_PRENSA = 8;

/** Lo que un organizador necesita para contratar. Solo lo ven otros creadores. */
export const kitPrensaSchema = z.object({
  rider: z.string(),
  bpmMinimo: z.number().int().nullable(),
  bpmMaximo: z.number().int().nullable(),
  fotos: z
    .array(
      z.object({
        id: z.uuid(),
        url: urlRecursoSchema,
        descripcion: z.string(),
        /** Solo se ofrece para descargar si quien la subió lo permitió. */
        descargable: z.boolean(),
      }),
    )
    .max(MAXIMO_FOTOS_PRENSA),
});
export type KitPrensa = z.infer<typeof kitPrensaSchema>;

/** Todo lo que se edita en "Editar perfil". */
export const perfilEstudioSchema = miEstudioSchema.extend({
  generos: z.array(z.string()),
  biografiaCorta: z.string(),
  biografia: z.string(),
  enlaces: z.array(
    z.object({ plataforma: z.enum(PLATAFORMAS), url: urlSeguraSchema }),
  ),
  botonDinamico: botonDinamicoSchema,
  tema: z.enum(TEMAS_REPRODUCTOR),
  /** Muestra "Solicitar fecha" en su perfil. */
  recibeFechas: z.boolean(),
  /** A dónde llegan las solicitudes de fecha. null: al correo de la cuenta. */
  correoContacto: z.string().nullable(),
  kit: kitPrensaSchema,
  conMarcaVoz: z.boolean(),
});
export type PerfilEstudio = z.infer<typeof perfilEstudioSchema>;

const DOMINIOS_PLATAFORMA: Record<(typeof PLATAFORMAS)[number], RegExp> = {
  spotify: /^(open\.)?spotify\.com$|^spotify\.link$/,
  youtube: /^(www\.|m\.|music\.)?youtube\.com$|^youtu\.be$/,
  'apple-music': /^(geo\.)?(music|itunes)\.apple\.com$/,
  soundcloud: /^((www|m|on)\.)?soundcloud\.com$/,
};
/** El ícono de Spotify solo puede llevar a Spotify: así nadie disfraza un enlace. */
const enlacePlataformaSchema = z
  .strictObject({ plataforma: z.enum(PLATAFORMAS), url: urlSeguraSchema })
  .refine(
    ({ plataforma, url }) =>
      z
        .url({ protocol: /^https$/, hostname: DOMINIOS_PLATAFORMA[plataforma] })
        .safeParse(url).success,
    { path: ['url'], message: 'Ese enlace no es de esta plataforma.' },
  );

const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const bpmKit = z.number().int().min(BPM_MINIMO).max(BPM_MAXIMO).nullable();

export const editarPerfilSchema = z
  .strictObject({
    nombre: lineaLibre(80).optional(),
    roles: rolesCreadorSchema.optional(),
    ciudad: z.enum(CIUDADES).optional(),
    generos: generosSchema.optional(),
    biografiaCorta: textoOpcional(200).optional(),
    biografia: textoOpcional(5000).optional(),
    fotoId: z.uuid().optional(),
    colores: z
      .strictObject({ primario: colorSchema, secundario: colorSchema })
      .optional(),
    enlaces: z
      .array(enlacePlataformaSchema)
      .max(PLATAFORMAS.length)
      .refine(
        (e) => new Set(e.map((x) => x.plataforma)).size === e.length,
        'Hay una plataforma repetida.',
      )
      .optional(),
    botonDinamico: botonDinamicoSchema.optional(),
    tema: z.enum(TEMAS_REPRODUCTOR).optional(),
    recibeFechas: z.boolean().optional(),
    correoContacto: correoSchema.nullable().optional(),
    rider: textoOpcional(3000).optional(),
    bpmMinimo: bpmKit.optional(),
    bpmMaximo: bpmKit.optional(),
    /** Marca de voz para las muestras de los beats; null la quita. */
    marcaVozId: z.uuid().nullable().optional(),
  })
  .refine((c) => Object.keys(c).length > 0);
export type EditarPerfil = z.infer<typeof editarPerfilSchema>;

export const nuevaFotoPrensaSchema = z.strictObject({
  medioId: z.uuid(),
  descripcion: lineaLibre(150),
  descargable: z.boolean(),
});
export type NuevaFotoPrensa = z.infer<typeof nuevaFotoPrensaSchema>;
