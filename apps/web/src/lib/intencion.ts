import { z } from 'zod';

/** Lo que se marca con un toque: seguir a un artista o guardar una canción. */
export type Marca = 'artistas' | 'canciones';
export type Intencion = { tipo: Marca; id: string };

const CLAVE = 'escena:pendiente';
const VIGENCIA_MS = 60 * 60 * 1000;

const esquema = z.object({
  tipo: z.enum(['artistas', 'canciones']),
  id: z.uuid(),
  vence: z.number(),
});

/**
 * Lo que la persona quiso hacer sin cuenta ("Seguir"). Se guarda en su equipo una hora:
 * tiempo para crear la cuenta y confirmar el correo.
 */
export function guardarIntencion(
  intencion: Intencion,
  ahora = Date.now(),
): void {
  try {
    localStorage.setItem(
      CLAVE,
      JSON.stringify({ ...intencion, vence: ahora + VIGENCIA_MS }),
    );
  } catch {
    // Sin almacenamiento (modo privado): entra y toca el botón otra vez.
  }
}

/** La devuelve una sola vez, si no ha vencido. */
export function tomarIntencion(ahora = Date.now()): Intencion | null {
  try {
    const texto = localStorage.getItem(CLAVE);
    localStorage.removeItem(CLAVE);
    const r = esquema.safeParse(JSON.parse(texto ?? 'null'));
    if (!r.success || r.data.vence < ahora) return null;
    return { tipo: r.data.tipo, id: r.data.id };
  } catch {
    return null;
  }
}
