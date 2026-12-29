import { z } from 'zod';
import { correoSchema } from './lista-espera.js';
import { slugArtistaSchema } from './slug.js';
import { codigoFundadorTextoSchema } from './texto.js';

// ---------------------------------------------------------------------------
// Edad
// ---------------------------------------------------------------------------

/** Edad mínima para tener cuenta. */
export const EDAD_MINIMA = 14;
/** Con menos de esta edad, la cuenta necesita la autorización de un acudiente. */
export const MAYORIA_DE_EDAD = 18;

/** El día de hoy en Colombia, AAAA-MM-DD (el servidor puede estar en otra zona horaria). */
export function hoyEnColombia(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

/** Años cumplidos. Las dos fechas van como AAAA-MM-DD. */
export function calcularEdad(
  fechaNacimiento: string,
  hoy: string = hoyEnColombia(),
): number {
  const [aN, mN, dN] = fechaNacimiento.split('-').map(Number) as [
    number,
    number,
    number,
  ];
  const [aH, mH, dH] = hoy.split('-').map(Number) as [number, number, number];
  const yaCumplio = mH > mN || (mH === mN && dH >= dN);
  return aH - aN - (yaCumplio ? 0 : 1);
}

export const necesitaAcudiente = (edad: number): boolean =>
  edad >= EDAD_MINIMA && edad < MAYORIA_DE_EDAD;

// ---------------------------------------------------------------------------
// Textos de consentimiento, por versión. Si un texto cambia se agrega una versión
// nueva: las anteriores no se editan nunca (son la prueba de lo que se aceptó).
// ---------------------------------------------------------------------------

export const TEXTOS_CONSENTIMIENTO_REGISTRO = {
  '2026-12-22': {
    autorizacion:
      'Acepto el tratamiento de mis datos personales para crear y usar mi cuenta en Escena, según la Ley 1581 de 2012 y la política de privacidad.',
  },
} as const;
export type VersionConsentimientoRegistro =
  keyof typeof TEXTOS_CONSENTIMIENTO_REGISTRO;
export const VERSION_CONSENTIMIENTO_REGISTRO: VersionConsentimientoRegistro =
  '2026-12-22';

export const TEXTOS_CONSENTIMIENTO_ACUDIENTE = {
  '2026-12-22': {
    certificacion:
      'Certifico que soy el padre, la madre o el tutor legal de esta persona, o el acudiente a su cargo.',
    autorizacion:
      'Al tocar «Autorizo», permito que Escena trate sus datos personales para crear y usar su cuenta, según la Ley 1581 de 2012 y la política de privacidad. Puedo revocar esta autorización en cualquier momento.',
  },
} as const;
export type VersionConsentimientoAcudiente =
  keyof typeof TEXTOS_CONSENTIMIENTO_ACUDIENTE;
export const VERSION_CONSENTIMIENTO_ACUDIENTE: VersionConsentimientoAcudiente =
  '2026-12-22';

const versionesRegistro = Object.keys(TEXTOS_CONSENTIMIENTO_REGISTRO) as [
  VersionConsentimientoRegistro,
  ...VersionConsentimientoRegistro[],
];
const versionesAcudiente = Object.keys(TEXTOS_CONSENTIMIENTO_ACUDIENTE) as [
  VersionConsentimientoAcudiente,
  ...VersionConsentimientoAcudiente[],
];

// ---------------------------------------------------------------------------
// Datos de la cuenta
// ---------------------------------------------------------------------------

export const ROLES = ['fan', 'artista', 'moderador', 'administrador'] as const;
export type Rol = (typeof ROLES)[number];

/**
 * "activa": se usa con normalidad. "pendiente": espera al acudiente.
 * "bloqueada": el acudiente negó o revocó la autorización; se borra a los 30 días.
 * "suspendida": moderación la suspendió por un tiempo o de forma indefinida.
 */
export const ESTADOS_CUENTA = [
  'activa',
  'pendiente',
  'bloqueada',
  'suspendida',
] as const;
export type EstadoCuenta = (typeof ESTADOS_CUENTA)[number];

/** Mismas reglas que la dirección de un artista: así nadie suplanta a la plataforma. */
export const nombreUsuarioSchema = slugArtistaSchema;

export const CONTRASENA_MINIMA = 8;
export const CONTRASENA_MAXIMA = 128;
const CONTRASENAS_COMUNES = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '87654321',
  '11111111',
  '00000000',
  'password',
  'password1',
  'qwertyui',
  'qwerty123',
  'contraseña',
  'contrasena',
  'colombia',
  'cucuta123',
  'escena123',
  'abcd1234',
  'iloveyou',
  'tequiero',
]);
export const contrasenaSchema = z
  .string()
  .min(CONTRASENA_MINIMA, `Usa al menos ${CONTRASENA_MINIMA} caracteres.`)
  .max(CONTRASENA_MAXIMA, `Usa máximo ${CONTRASENA_MAXIMA} caracteres.`)
  .refine(
    (c) => !CONTRASENAS_COMUNES.has(c.toLowerCase()),
    'Esa contraseña es muy fácil de adivinar. Elige otra.',
  );

export const fechaNacimientoSchema = z.iso
  .date('Escribe una fecha completa, por ejemplo 24/07/2000.')
  .refine((f) => {
    const edad = calcularEdad(f);
    return edad >= 0 && edad <= 120;
  }, 'Revisa el año de tu fecha de nacimiento.');

export const PARENTESCOS = ['madre', 'padre', 'tutor', 'otro'] as const;
export type Parentesco = (typeof PARENTESCOS)[number];
export const NOMBRES_PARENTESCO: Record<Parentesco, string> = {
  madre: 'Madre',
  padre: 'Padre',
  tutor: 'Tutor legal',
  otro: 'Otro acudiente',
};

export const datosAcudienteSchema = z.strictObject({
  nombre: z
    .string()
    .trim()
    .min(3, 'Escribe el nombre completo de tu acudiente.')
    .max(120)
    // Letras de cualquier idioma, espacios, puntos, apóstrofos y guiones.
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u, 'Escribe solo el nombre.'),
  correo: correoSchema,
  parentesco: z.enum(PARENTESCOS, { error: 'Elige el parentesco.' }),
});
export type DatosAcudiente = z.infer<typeof datosAcudienteSchema>;

// ---------------------------------------------------------------------------
// Peticiones. Todas rechazan campos desconocidos (nadie puede mandar "rol" o "estado").
// ---------------------------------------------------------------------------

export const registroSchema = z
  .strictObject({
    nombreUsuario: nombreUsuarioSchema,
    correo: correoSchema,
    contrasena: contrasenaSchema,
    fechaNacimiento: fechaNacimientoSchema,
    acepta: z.literal(true, {
      error: 'Marca la casilla de autorización para continuar.',
    }),
    versionConsentimiento: z.enum(versionesRegistro),
    /** Obligatorio de 14 a 17 años; el servidor lo comprueba con la fecha. */
    acudiente: datosAcudienteSchema.optional(),
    /** Código de fundador. Obligatorio mientras Escena sea con invitación. */
    codigo: codigoFundadorTextoSchema.optional(),
    /** Versión de los términos que aceptó. Obligatoria cuando hay términos. */
    terminos: z.string().max(40).optional(),
  })
  .refine((r) => r.acudiente?.correo !== r.correo, {
    path: ['acudiente', 'correo'],
    message: 'El correo de tu acudiente debe ser distinto al tuyo.',
  });
export type Registro = z.infer<typeof registroSchema>;

/** Quién puede crear una cuenta hoy. */
export const estadoRegistroSchema = z.object({
  registro: z.enum(['abierto', 'con-codigo', 'cerrado']),
  /** Si se aceptan cuentas de 14 a 17 años, con permiso del acudiente. */
  menores: z.boolean(),
});
export type EstadoRegistro = z.infer<typeof estadoRegistroSchema>;

/** Los 6 números de la app, o un código de respaldo (abcde-12345). */
export const codigoDosPasosSchema = z
  .string()
  .trim()
  .regex(
    /^(\d{6}|[A-Za-z0-9]{5}-[A-Za-z0-9]{5})$/,
    'Escribe los 6 números de tu app o un código de respaldo.',
  );

export const ingresoSchema = z.strictObject({
  correo: correoSchema,
  contrasena: z.string().min(1).max(CONTRASENA_MAXIMA),
  /** Segundo paso: solo lo piden las cuentas que lo tienen activado. */
  codigo: codigoDosPasosSchema.optional(),
});
export type Ingreso = z.infer<typeof ingresoSchema>;

export const soloCorreoSchema = z.strictObject({ correo: correoSchema });
export type SoloCorreo = z.infer<typeof soloCorreoSchema>;

const tokenSchema = z
  .string()
  .min(16)
  .max(2000)
  .regex(/^[\w.-]+$/);
export const soloTokenSchema = z.strictObject({ token: tokenSchema });
export type SoloToken = z.infer<typeof soloTokenSchema>;

export const restablecerSchema = z.strictObject({
  token: tokenSchema,
  contrasena: contrasenaSchema,
});
export type Restablecer = z.infer<typeof restablecerSchema>;

export const editarCuentaSchema = z
  .strictObject({
    nombreUsuario: nombreUsuarioSchema.optional(),
    mostrarExplicito: z.boolean().optional(),
  })
  .refine((c) => Object.keys(c).length > 0);
export type EditarCuenta = z.infer<typeof editarCuentaSchema>;

export const cambiarContrasenaSchema = z.strictObject({
  actual: z.string().min(1).max(CONTRASENA_MAXIMA),
  nueva: contrasenaSchema,
});
export type CambiarContrasena = z.infer<typeof cambiarContrasenaSchema>;

export const cambiarCorreoSchema = z.strictObject({
  correo: correoSchema,
  contrasena: z.string().min(1).max(CONTRASENA_MAXIMA),
});
export type CambiarCorreo = z.infer<typeof cambiarCorreoSchema>;

export const eliminarCuentaSchema = z.strictObject({
  contrasena: z.string().min(1).max(CONTRASENA_MAXIMA),
});
export type EliminarCuenta = z.infer<typeof eliminarCuentaSchema>;

/** Respuesta del acudiente desde su enlace. */
export const respuestaAcudienteSchema = z.discriminatedUnion('decision', [
  z.strictObject({
    decision: z.literal('autorizar'),
    token: tokenSchema,
    certifica: z.literal(true),
    versionConsentimiento: z.enum(versionesAcudiente),
  }),
  z.strictObject({ decision: z.literal('negar'), token: tokenSchema }),
]);
export type RespuestaAcudiente = z.infer<typeof respuestaAcudienteSchema>;

// ---------------------------------------------------------------------------
// Respuestas
// ---------------------------------------------------------------------------

export const ESTADOS_ACUDIENTE = [
  'pendiente',
  'autorizada',
  'negada',
  'revocada',
] as const;
export type EstadoAcudiente = (typeof ESTADOS_ACUDIENTE)[number];

/** Lo que cada persona ve de su propia cuenta. */
export const miCuentaSchema = z.object({
  nombreUsuario: z.string(),
  correo: z.string(),
  rol: z.enum(ROLES),
  estado: z.enum(ESTADOS_CUENTA),
  esMenor: z.boolean(),
  mostrarExplicito: z.boolean(),
  /** Verificación en dos pasos activa. Obligatoria para moderar. */
  dosPasos: z.boolean(),
  /** Fin de la suspensión; null si no hay, o si es indefinida. */
  suspendidaHasta: z.iso.datetime().nullable(),
  /** Día en que se borra la cuenta si el acudiente no la autoriza. */
  borrarEn: z.iso.datetime().nullable(),
  acudiente: z
    .object({
      nombre: z.string(),
      correo: z.string(),
      parentesco: z.enum(PARENTESCOS),
      estado: z.enum(ESTADOS_ACUDIENTE),
      /** Vencimiento del enlace mientras la solicitud está pendiente. */
      venceEn: z.iso.datetime().nullable(),
    })
    .nullable(),
});
export type MiCuenta = z.infer<typeof miCuentaSchema>;

/** Lo que ve el acudiente al abrir su enlace. */
export const solicitudAcudienteSchema = z.object({
  /** Qué permite hacer este enlace. */
  accion: z.enum(['responder', 'revocar']),
  nombreAcudiente: z.string(),
  parentesco: z.enum(PARENTESCOS),
  menor: z.object({
    nombreUsuario: z.string(),
    correo: z.string(),
    edad: z.number().int(),
  }),
});
export type SolicitudAcudiente = z.infer<typeof solicitudAcudienteSchema>;

export const respuestaRegistroSchema = z.object({
  /** Sale de la fecha de nacimiento, no de si el correo existe. */
  siguiente: z.enum(['confirmar-correo', 'esperar-acudiente']),
});
export type RespuestaRegistro = z.infer<typeof respuestaRegistroSchema>;

/** Códigos que la web usa para decidir qué mostrar. */
export const CODIGOS_ERROR = [
  'correo-sin-confirmar',
  'cuenta-pendiente',
  'cuenta-bloqueada',
  'nombre-ocupado',
  'registro-cerrado',
  'enlace-invalido',
  'contrasena-incorrecta',
  'codigo-invalido',
  'direccion-ocupada',
  'sin-verificar',
  'cuenta-suspendida',
  'falta-codigo',
  'codigo-incorrecto',
  'sesion-vieja',
  'faltan-dos-pasos',
  'solo-adultos',
] as const;
export type CodigoError = (typeof CODIGOS_ERROR)[number];

/** Correo de la bandeja de desarrollo (/dev/correos). No existe en producción. */
export const correoDesarrolloSchema = z.object({
  id: z.string(),
  para: z.string(),
  asunto: z.string(),
  parrafos: z.array(z.string()),
  boton: z.object({ texto: z.string(), url: z.string() }).nullable(),
  fecha: z.iso.datetime(),
});
export type CorreoDesarrollo = z.infer<typeof correoDesarrolloSchema>;
