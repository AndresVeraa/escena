import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

const vacioEsNada = (v: unknown) => (v === '' ? undefined : v);
const entornoSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    API_URL: z.preprocess(
      vacioEsNada,
      z.url({ protocol: /^https?$/ }).default('http://localhost:3001'),
    ),
    SECRETO_WORKER: z.preprocess(vacioEsNada, z.string().min(32).optional()),
    CARPETA_DATOS: z.preprocess(
      vacioEsNada,
      z.string().default(join(homedir(), '.escena')),
    ),
    FFMPEG: z.preprocess(vacioEsNada, z.string().default('ffmpeg')),
    FFPROBE: z.preprocess(vacioEsNada, z.string().default('ffprobe')),
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.SECRETO_WORKER, {
    path: ['SECRETO_WORKER'],
    message: 'Es obligatorio en producción.',
  });
export type Entorno = z.infer<typeof entornoSchema>;

/** No arranca si falta algo, y dice qué sin mostrar valores. */
export function leerEntorno(variables: NodeJS.ProcessEnv): Entorno {
  const r = entornoSchema.safeParse(variables);
  if (r.success) return r.data;
  throw new Error(
    `Revisa estas variables: ${r.error.issues
      .map((i) => `${i.path.join('.')} (${i.message})`)
      .join('; ')}`,
  );
}

/**
 * El secreto con el que se identifica ante la API. En desarrollo sale del secreto local
 * que ella crea (misma cuenta que `secretoDelWorker` en apps/api). Devuelve null mientras
 * no exista: la API todavía no ha arrancado por primera vez.
 */
export function secretoWorker(entorno: Entorno): string | null {
  if (entorno.SECRETO_WORKER) return entorno.SECRETO_WORKER;
  try {
    const local = readFileSync(
      join(entorno.CARPETA_DATOS, 'secreto-desarrollo'),
      'utf8',
    ).trim();
    return createHmac('sha256', local)
      .update('worker:local')
      .digest('base64url');
  } catch {
    return null;
  }
}
