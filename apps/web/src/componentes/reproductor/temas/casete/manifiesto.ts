import { z } from 'zod';
import type { GeometriaCasete } from './motor';
import datos from './tema.json';

/**
 * Manifiesto del tema casete. Todas las medidas están en píxeles del lienzo cuadrado
 * de las capas, como el del tocadiscos. Mientras no lleguen las capas realistas de
 * Gemini, la escena se dibuja en código con estas mismas medidas; después se ajustan
 * en el calibrador.
 */
const punto = z.object({ x: z.number(), y: z.number() });
const caja = z.object({
  x: z.number(),
  y: z.number(),
  ancho: z.number().positive(),
  alto: z.number().positive(),
});
const sonido = z.string().regex(/^\/temas\/casete\/[a-z0-9-]+\.wav$/);

export const manifiestoCaseteSchema = z
  .object({
    version: z.literal(1),
    lienzo: z.number().int().positive(),
    recorte: caja,
    puerta: caja,
    casete: caja,
    carretes: z.object({
      izquierdo: punto,
      derecho: punto,
      /** El eje blanco con dientes que gira. */
      radioEje: z.number().positive(),
      /** Rollo de cinta: radio donde empieza y radio con toda la cinta, por formato. */
      rollo: z.object({
        eje: z.number().positive(),
        lleno: z.object({
          normal: z.number().positive(),
          corto: z.number().positive(),
        }),
      }),
    }),
    teclas: z.object({
      x: z.number(),
      y: z.number(),
      ancho: z.number().positive(),
      alto: z.number().positive(),
      separacion: z.number().min(0),
      /** Cuánto baja una tecla hundida. */
      hundimiento: z.number().min(0),
    }),
    medidores: z.object({
      izquierdo: caja,
      derecho: caja,
      /** Recorrido de la aguja a cada lado de la vertical, en grados. */
      angulo: z.number().min(10).max(80),
    }),
    contador: caja,
    sonidos: z.object({ tecla: sonido, cinta: sonido }),
  })
  .strict()
  .refine(
    (m) =>
      m.carretes.rollo.eje < m.carretes.rollo.lleno.corto &&
      m.carretes.rollo.lleno.corto < m.carretes.rollo.lleno.normal,
    { message: 'Los rollos deben cumplir: eje < corto < normal.' },
  )
  .refine(
    (m) =>
      m.carretes.rollo.lleno.normal + m.carretes.rollo.eje <
      m.carretes.derecho.x - m.carretes.izquierdo.x,
    { message: 'Un rollo lleno y uno vacío no pueden tocarse.' },
  );

export type ManifiestoCasete = z.infer<typeof manifiestoCaseteSchema>;

/** El manifiesto se valida al cargar: si una medida está mal, falla en desarrollo y en las pruebas. */
export const TEMA_CASETE = manifiestoCaseteSchema.parse(datos);

/** Lo que el motor necesita: los rollos en medidas relativas (el normal lleno mide 1). */
export function geometriaCasete(m: ManifiestoCasete): GeometriaCasete {
  const { eje, lleno } = m.carretes.rollo;
  return {
    rollos: {
      normal: { eje: eje / lleno.normal, lleno: 1 },
      corto: { eje: eje / lleno.normal, lleno: lleno.corto / lleno.normal },
    },
  };
}
