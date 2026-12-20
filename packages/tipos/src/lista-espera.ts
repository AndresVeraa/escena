import { z } from 'zod';

/**
 * Textos de consentimiento de la lista de espera, por versión.
 * El servidor guarda el texto exacto de la versión que la persona aceptó.
 * Si el texto cambia, se agrega una versión nueva: las anteriores no se editan nunca.
 */
export const TEXTOS_CONSENTIMIENTO_LISTA_ESPERA = {
  '2026-12-19':
    'Acepto el tratamiento de mis datos personales para recibir el aviso del lanzamiento de Escena, según la Ley 1581 de 2012 y la política de privacidad.',
} as const;

export type VersionConsentimientoListaEspera = keyof typeof TEXTOS_CONSENTIMIENTO_LISTA_ESPERA;

/** Versión que muestra hoy el formulario. */
export const VERSION_CONSENTIMIENTO_LISTA_ESPERA: VersionConsentimientoListaEspera = '2026-12-19';

const versiones = Object.keys(TEXTOS_CONSENTIMIENTO_LISTA_ESPERA) as [
  VersionConsentimientoListaEspera,
  ...VersionConsentimientoListaEspera[],
];

/** Correo normalizado: sin espacios, en minúsculas y con un máximo de 254 caracteres. */
export const correoSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: 'Escribe un correo completo, por ejemplo nombre@correo.com' }));

/** Lo que manda el formulario "Muy pronto". Se rechaza cualquier campo que no esté aquí. */
export const solicitudListaEsperaSchema = z.strictObject({
  correo: correoSchema,
  /** La casilla de consentimiento: tiene que llegar marcada. */
  acepta: z.literal(true, { error: 'Marca la casilla para continuar.' }),
  versionConsentimiento: z.enum(versiones),
  /** Campo trampa: está oculto para las personas, así que debe llegar vacío. Los bots suelen llenarlo. */
  sitioWeb: z.string().max(200),
});

export type SolicitudListaEspera = z.infer<typeof solicitudListaEsperaSchema>;

/** La respuesta es siempre la misma, esté o no inscrito el correo: no revela quién está en la lista. */
export const respuestaListaEsperaSchema = z.object({ ok: z.literal(true) });

export type RespuestaListaEspera = z.infer<typeof respuestaListaEsperaSchema>;
