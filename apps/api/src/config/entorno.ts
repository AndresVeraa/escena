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
});

export type Entorno = z.infer<typeof entornoSchema>;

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
