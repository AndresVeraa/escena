import { z } from 'zod';

/**
 * Variables de entorno que la API necesita para arrancar.
 * Si falta alguna o no tiene el formato correcto, la API no arranca
 * (docs/seguridad.md, sección 7).
 */
const entornoSchema = z.object({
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
  /** Límite de inscripciones a la lista de espera por IP dentro de la ventana. */
  LISTA_ESPERA_MAX_POR_IP: z.coerce.number().int().min(1).max(1000).default(10),
  LISTA_ESPERA_VENTANA_MINUTOS: z.coerce
    .number()
    .int()
    .min(1)
    .max(1440)
    .default(15),
});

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
