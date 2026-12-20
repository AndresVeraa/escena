import { z } from 'zod';
import datos from './tema.json';

/**
 * Manifiesto de un tema de tocadiscos por capas. Todas las medidas están en píxeles
 * del lienzo cuadrado de las capas (base.png y brazo.png ocupan el lienzo completo).
 * Se ajusta en /diseno/calibrar.
 *
 * Ángulos del brazo: en grados CSS (positivo = sentido de las agujas del reloj en
 * pantalla), con 0 = la posición en que viene dibujado brazo.png (en su soporte).
 */
const punto = z.object({ x: z.number(), y: z.number() });
const ruta = z
  .string()
  .regex(/^\/temas\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|png|wav)$/);

/** Un tamaño de disco. Los radios están en píxeles del lienzo, como todo lo demás. */
const discoSchema = z
  .object({
    radio: z.number().positive(),
    radioEtiqueta: z.number().positive(),
    /** Donde empieza la música (la aguja baja aquí al inicio del lado). */
    radioSurcoExterior: z.number().positive(),
    /** Donde termina la música del lado. */
    radioSurcoInterior: z.number().positive(),
    /** Vueltas por minuto: 33⅓ los de 12 pulgadas, 45 los de 7. */
    rpm: z.number().positive().max(78),
  })
  .refine(
    (d) =>
      d.radioEtiqueta < d.radioSurcoInterior &&
      d.radioSurcoInterior < d.radioSurcoExterior &&
      d.radioSurcoExterior <= d.radio,
    {
      message:
        'Los radios deben cumplir: etiqueta < surco interior < surco exterior ≤ disco.',
    },
  );

/** Sencillos en 7 pulgadas; EP y álbumes en 12. */
export const FORMATOS_DISCO = ['12', '7'] as const;
export type FormatoDisco = (typeof FORMATOS_DISCO)[number];

export const manifiestoTocadiscosSchema = z
  .object({
    version: z.literal(2),
    lienzo: z.number().int().positive(),
    /** Parte del lienzo que se muestra (la base sin márgenes vacíos). */
    recorte: z.object({
      x: z.number().min(0),
      y: z.number().min(0),
      ancho: z.number().positive(),
      alto: z.number().positive(),
    }),
    capas: z.object({ base: ruta, plato: ruta, disco: ruta, brazo: ruta }),
    /** Eje del plato: el disco y el plato giran alrededor de este punto. */
    centro: punto,
    plato: z.object({ radio: z.number().positive() }),
    discos: z.object({ '12': discoSchema, '7': discoSchema }),
    /** Anillos lisos entre canción y canción (su ancho, en píxeles del lienzo). */
    anillo: z.object({ ancho: z.number().min(1).max(12) }),
    brazo: z.object({
      /** Eje de giro del brazo. */
      pivote: punto,
      /** Punta de la aguja con el brazo en su soporte (ángulo 0). */
      aguja: punto,
      /** Cuánto crece el brazo al levantarse (visto desde arriba, se acerca a la cámara). */
      escalaLevantado: z.number().min(1).max(1.2),
    }),
    funda: z.object({
      /** Tamaño de la funda respecto al diámetro del disco. */
      escala: z.number().min(1).max(1.3),
      /** Cuánto se aleja el disco hacia la funda, en diámetros de funda. */
      separacion: z.number().min(0.3).max(1.5),
    }),
    sonidos: z.object({ crujido: ruta }),
  })
  .refine((m) => m.discos['7'].radio < m.discos['12'].radio, {
    message: 'El disco de 7 pulgadas debe ser menor que el de 12.',
  })
  .refine((m) => m.discos['12'].radio <= m.plato.radio, {
    message: 'El disco de 12 pulgadas no puede ser más grande que el plato.',
  });

export type ManifiestoTocadiscos = z.infer<typeof manifiestoTocadiscosSchema>;

/** Manifiesto del tocadiscos de Escena. Si no es válido, la página falla al cargar (y las pruebas). */
export const TEMA_TOCADISCOS = manifiestoTocadiscosSchema.parse(datos);
