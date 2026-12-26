import { z } from 'zod';
import { CORREO_PENDIENTE } from './publico';

const esPrivada = (url: URL) =>
  ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
  url.hostname.endsWith('.railway.internal');

const entornoPublicoSchema = z.object({
  /** La usa solo el servidor de la web; en Railway es la dirección de la red privada. */
  API_URL: z
    .url({ protocol: /^https?$/, error: 'debe ser una dirección web' })
    .refine((v) => {
      const url = new URL(v);
      return url.protocol === 'https:' || esPrivada(url);
    }, 'debe usar https o la red privada'),
  /** Origen de R2, para que la política de seguridad deje cargar audio y fotos. */
  ORIGEN_ARCHIVOS: z
    .url({ protocol: /^https$/, error: 'debe empezar con https://' })
    .refine((v) => new URL(v).origin === v, 'va sin rutas ni barra final'),
  PORTADA: z
    .enum(['muy-pronto', 'abierta'], {
      error: 'debe ser "muy-pronto" o "abierta"',
    })
    .optional(),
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
