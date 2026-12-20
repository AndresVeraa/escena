import { z } from 'zod';

/**
 * Temas del reproductor que existen hoy. Cada artista elige el suyo; quien escucha
 * puede cambiarlo y su elección se guarda en su equipo.
 */
export const TEMAS_REPRODUCTOR = ['tocadiscos', 'casete'] as const;
export type TemaReproductor = (typeof TEMAS_REPRODUCTOR)[number];

export const NOMBRES_TEMA_REPRODUCTOR: Record<TemaReproductor, string> = {
  tocadiscos: 'Tocadiscos',
  casete: 'Casete',
};

/** Una hora de audio a 60 muestras por segundo: el máximo que se acepta. */
const MAXIMO_MUESTRAS = 60 * 60 * 60;

/**
 * Envolvente del volumen de una canción, calculada de antemano (por el worker; en
 * el prototipo, con un script). La usan los medidores de aguja del casete, que así
 * no necesitan analizar el audio mientras suena.
 *
 * Cada valor es la posición de la aguja de un medidor de volumen clásico: 0 en
 * reposo, 0,71 en la marca de 0 y 1 en el tope.
 */
export const envolventeSchema = z
  .object({
    version: z.literal(1),
    muestrasPorSegundo: z.number().int().min(5).max(60),
    /** Uno o dos canales (izquierdo y derecho). */
    canales: z
      .array(z.array(z.number().min(0).max(1)).max(MAXIMO_MUESTRAS))
      .min(1)
      .max(2),
  })
  .strict()
  .refine((e) => e.canales.every((c) => c.length === e.canales[0]!.length), {
    message: 'Los canales deben tener las mismas muestras.',
  });

export type Envolvente = z.infer<typeof envolventeSchema>;
