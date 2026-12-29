import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

/**
 * Variables de entorno que la API necesita para arrancar.
 * Si falta alguna o no tiene el formato correcto, la API no arranca
 * (docs/seguridad.md, sección 7).
 */
/**
 * Origen de un equipo de tu red local (wifi de la casa): http://192.168.x.x:3000.
 * Solo se aceptan direcciones privadas, nunca un dominio de internet.
 */
const origenRedLocalSchema = z
  .string()
  .trim()
  .regex(
    /^http:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):\d{2,5}$/,
  );

/**
 * Dirección de Postgres. Fuera de este computador exige conexión cifrada, y la directa de
 * Neon: la "-pooler" rechaza el tiempo máximo por consulta y el candado de migraciones.
 */
export const direccionPostgresSchema = z
  .url({ protocol: /^postgres(ql)?$/ })
  .refine((v) => {
    const { hostname, searchParams } = new URL(v);
    if (['localhost', '127.0.0.1'].includes(hostname)) return true;
    return (
      ['require', 'verify-full'].includes(searchParams.get('sslmode') ?? '') &&
      !searchParams.has('uselibpqcompat') &&
      !hostname.split('.')[0]!.endsWith('-pooler')
    );
  });

const VARIABLES_BASE = ['URL_BASE_DATOS'] as const;
const VARIABLES_R2 = [
  'R2_CUENTA',
  'R2_CLAVE_ID',
  'R2_CLAVE_SECRETA',
  'R2_BUCKET',
] as const;
const VARIABLES_CORREO = ['RESEND_CLAVE', 'CORREO_REMITENTE'] as const;

const entornoSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    /** Dirección de la web. Es el único origen al que la API le responde (CORS). */
    WEB_ORIGIN: z.url({ protocol: /^https?$/ }),
    /**
     * Cuántos proxies hay delante de la API (Railway pone 1). Sirve para leer la IP real.
     * En 0, la API no confía en el encabezado X-Forwarded-For, que cualquiera puede falsificar.
     */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    /**
     * SOLO DESARROLLO: otros orígenes de tu red local a los que la API responde (CORS),
     * por ejemplo la web abierta desde tu celular. Separados por comas.
     * En producción debe estar vacío o la API no arranca.
     */
    ORIGENES_DESARROLLO: z
      .string()
      .default('')
      .transform((texto) =>
        texto
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
      )
      .pipe(z.array(origenRedLocalSchema).max(5)),
    /** Límite de inscripciones a la lista de espera por IP dentro de la ventana. */
    LISTA_ESPERA_MAX_POR_IP: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(10),
    LISTA_ESPERA_VENTANA_MINUTOS: z.coerce
      .number()
      .int()
      .min(1)
      .max(1440)
      .default(15),
    /**
     * Firma las cookies de sesión y los enlaces de correo. Obligatorio en producción.
     * En desarrollo, si falta, se genera uno y se guarda en CARPETA_DATOS.
     */
    SECRETO_SESIONES: z.string().min(32).optional(),
    /**
     * SOLO DESARROLLO: dónde vive la base local, fuera del repositorio.
     * "memoria" no guarda nada en el disco (lo usan las pruebas).
     */
    CARPETA_DATOS: z.string().min(1).optional(),
    /**
     * Quién puede crear cuentas: todos, solo con código de fundador, o nadie. En producción
     * nace cerrado.
     */
    REGISTRO_ABIERTO: z.enum(['si', 'con-codigo', 'no']).optional(),
    /**
     * Si se aceptan cuentas de 14 a 17 años. En producción nace apagado: primero lo tiene
     * que aprobar el abogado.
     */
    REGISTRO_MENORES: z.enum(['si', 'no']).optional(),
    /** Postgres (Neon). Sin ella, en desarrollo se usa la base local. */
    URL_BASE_DATOS: direccionPostgresSchema.optional(),
    /** Archivos y audio en Cloudflare R2. Las cuatro van juntas. */
    R2_CUENTA: z
      .string()
      .regex(/^[0-9a-f]{32}$/)
      .optional(),
    R2_CLAVE_ID: z.string().min(16).optional(),
    R2_CLAVE_SECRETA: z.string().min(32).optional(),
    R2_BUCKET: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)
      .optional(),
    /** Correos con Resend. Las dos van juntas. */
    RESEND_CLAVE: z.string().startsWith('re_').optional(),
    CORREO_REMITENTE: z.string().min(5).max(200).optional(),
    /**
     * Con el que el worker de audio se identifica. El mismo valor en los dos servicios.
     * En desarrollo, si falta, los dos lo sacan de CARPETA_DATOS.
     */
    SECRETO_WORKER: z.string().min(32).optional(),
    /** Avisos de errores. Opcional: sin ella, los errores quedan en el registro. */
    SENTRY_DSN: z.url({ protocol: /^https$/ }).optional(),
  })
  .superRefine((e, ctx) => {
    const exigir = (variables: readonly (keyof typeof e)[]) => {
      for (const v of variables)
        if (!e[v])
          ctx.addIssue({ code: 'custom', path: [v], message: 'Falta.' });
    };
    // En producción hacen falta todos los servicios. En desarrollo, ninguno; pero si
    // se empieza a configurar uno, se exige completo.
    for (const grupo of [VARIABLES_BASE, VARIABLES_R2, VARIABLES_CORREO])
      if (e.NODE_ENV === 'production' || grupo.some((v) => e[v])) exigir(grupo);
  })
  .refine(
    (e) => e.NODE_ENV !== 'production' || e.ORIGENES_DESARROLLO.length === 0,
    {
      path: ['ORIGENES_DESARROLLO'],
      message: 'En producción no se permiten orígenes de desarrollo.',
    },
  )
  .refine((e) => e.NODE_ENV !== 'production' || e.SECRETO_SESIONES, {
    path: ['SECRETO_SESIONES'],
    message: 'En producción hace falta el secreto de las sesiones.',
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.SECRETO_WORKER, {
    path: ['SECRETO_WORKER'],
    message: 'En producción hace falta el secreto del worker de audio.',
  })
  .transform((e) => ({
    ...e,
    CARPETA_DATOS:
      e.CARPETA_DATOS ??
      (e.NODE_ENV === 'test' ? 'memoria' : join(homedir(), '.escena')),
    REGISTRO_ABIERTO:
      e.REGISTRO_ABIERTO ?? (e.NODE_ENV === 'production' ? 'no' : 'si'),
    REGISTRO_MENORES:
      (e.REGISTRO_MENORES ?? (e.NODE_ENV === 'production' ? 'no' : 'si')) ===
      'si',
  }));

export type Entorno = z.infer<typeof entornoSchema>;

/** Token para pedir el entorno ya validado a NestJS. */
export const ENTORNO = Symbol('ENTORNO');

export function leerEntorno(
  variables: NodeJS.ProcessEnv = process.env,
): Entorno {
  const resultado = entornoSchema.safeParse(variables);
  if (!resultado.success) {
    // Solo se muestran los nombres de las variables, nunca sus valores.
    const faltantes = resultado.error.issues
      .map((i) => i.path.join('.'))
      .join(', ');
    throw new Error(`Variables de entorno inválidas o faltantes: ${faltantes}`);
  }
  return resultado.data;
}
