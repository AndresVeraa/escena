import { z } from 'zod';
import { CORREO_PENDIENTE } from './publico';

const esLocal = (url: URL) =>
  ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);

const entornoPublicoSchema = z.object({
  NEXT_PUBLIC_API_URL: z
    .url({ error: 'debe ser una dirección web' })
    .refine((v) => {
      const url = new URL(v);
      return url.protocol === 'https:' || esLocal(url);
    }, 'debe usar https'),
  NEXT_PUBLIC_CORREO_CONTACTO: z
    .email({ error: 'debe ser un correo' })
    .refine(
      (v) => v !== CORREO_PENDIENTE && !v.endsWith('.invalid'),
      'todavía es el marcador',
    ),
});

/**
 * Se ejecuta al compilar y al arrancar en producción (desde next.config.ts).
 * Si falta una variable o el correo de contacto sigue siendo el marcador, se detiene.
 */
export function validarEntornoPublico(
  variables: NodeJS.ProcessEnv = process.env,
): void {
  const resultado = entornoPublicoSchema.safeParse(variables);
  if (!resultado.success) {
    const problemas = resultado.error.issues
      .map((i) => `${i.path.join('.')} ${i.message}`)
      .join('; ');
    throw new Error(
      `No se puede compilar la web para producción: ${problemas}.`,
    );
  }
}
