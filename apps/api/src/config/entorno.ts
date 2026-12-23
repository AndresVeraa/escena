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
    /** Si se pueden crear cuentas. En producción nace cerrado: el arranque es con invitación. */
    REGISTRO_ABIERTO: z.enum(['si', 'no']).optional(),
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
  .transform((e) => ({
    ...e,
    CARPETA_DATOS:
      e.CARPETA_DATOS ??
      (e.NODE_ENV === 'test' ? 'memoria' : join(homedir(), '.escena')),
    REGISTRO_ABIERTO:
      (e.REGISTRO_ABIERTO ?? (e.NODE_ENV === 'production' ? 'no' : 'si')) ===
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
