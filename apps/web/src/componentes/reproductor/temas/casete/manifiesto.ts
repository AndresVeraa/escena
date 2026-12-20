import { z } from 'zod';
import type { GeometriaCasete } from './motor';
import datos from './tema.json';

/**
 * Manifiesto del tema casete. Todas las medidas están en píxeles del lienzo cuadrado
 * de las capas (1024, el de cuerpo.png). Se ajusta en /diseno/calibrar.
 *
 * Orden de las capas, de atrás hacia adelante:
 * caras de los medidores · agujas · cifras del contador · cuerpo (con el hueco de la
 * puerta oscuro) · teclas · y encima, la puerta con su bisagra abajo: rollos de cinta ·
 * ejes · casete y etiqueta · acrílico de la ventana · puerta.
 */
const punto = z.object({ x: z.number(), y: z.number() });
const caja = z.object({
  x: z.number(),
  y: z.number(),
  ancho: z.number().positive(),
  alto: z.number().positive(),
});
/** Una capa recortada: su archivo y la caja del lienzo donde va. */
const capa = caja.extend({
  url: z.string().regex(/^\/temas\/casete\/[a-z0-9-]+\.webp$/),
});
const sonido = z.string().regex(/^\/temas\/casete\/[a-z0-9-]+\.wav$/);
const texto = z.object({ y: z.number(), tamano: z.number().positive() });

export const manifiestoCaseteSchema = z
  .object({
    version: z.literal(3),
    lienzo: z.number().int().positive(),
    recorte: caja,
    /** Ventana de la puerta (acrílico ahumado). */
    ventana: caja,
    /**
     * Puerta: se recorta de cuerpo.png y gira sobre su borde de abajo (la bisagra).
     * angulo: cuánto se inclina hacia adelante al abrirse, en grados.
     * perspectiva: distancia del ojo, en píxeles del lienzo.
     */
    puerta: caja.extend({
      angulo: z.number().min(5).max(80),
      perspectiva: z.number().min(300).max(10000),
    }),
    /** Casete en su lugar. */
    casete: caja,
    /** Etiqueta crema donde va el nombre del lanzamiento, escrito con Caveat. */
    etiqueta: caja.extend({ titulo: texto, artista: texto }),
    carretes: z.object({
      izquierdo: punto,
      derecho: punto,
      /** Radio del eje blanco que gira (el hueco del casete). */
      radioEje: z.number().positive(),
      /** Rollo de cinta: radio vacío y radio con toda la cinta, por formato. */
      rollo: z.object({
        eje: z.number().positive(),
        lleno: z.object({
          normal: z.number().positive(),
          corto: z.number().positive(),
        }),
      }),
    }),
    teclas: z.object({
      y: z.number(),
      alto: z.number().positive(),
      /** Los seis huecos, en orden: expulsar, retroceder, reproducir, adelantar, detener, pausa. */
      huecos: z
        .array(z.object({ x: z.number(), ancho: z.number().positive() }))
        .length(6),
      /** Cuánto sobresale la tecla de su hueco por cada lado. */
      margen: z.number().min(0),
      icono: texto,
      /** Cuánto baja una tecla hundida. */
      hundimiento: z.number().min(0),
    }),
    medidores: z.object({
      /** Pivote de la aguja izquierda; la derecha es la misma, desplazada. */
      pivote: punto,
      separacion: z.number().positive(),
      /** Recorrido de la aguja a cada lado de la vertical, en grados. */
      angulo: z.number().min(10).max(80),
    }),
    contador: caja,
    capas: z.object({
      /** Con el hueco de la puerta pintado oscuro. */
      cuerpo: capa,
      /** Recortada en la caja de la puerta. */
      puerta: z.object({ url: capa.shape.url }),
      casete: capa,
      /** Alineada con el primer hueco; en los demás se ajusta su ancho. */
      tecla: capa,
      caraMedidor: capa,
      agujaMedidor: capa,
      /** Centrada en su propio lienzo, porque gira. */
      ejeCarrete: z.object({ url: capa.shape.url }),
    }),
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
  )
  .refine(
    (m) =>
      m.ventana.x >= m.puerta.x &&
      m.ventana.y >= m.puerta.y &&
      m.ventana.x + m.ventana.ancho <= m.puerta.x + m.puerta.ancho &&
      m.ventana.y + m.ventana.alto <= m.puerta.y + m.puerta.alto,
    { message: 'La ventana tiene que quedar dentro de la puerta.' },
  )
  .refine(
    (m) =>
      m.teclas.huecos.every(
        (h, i) =>
          i === 0 ||
          h.x >= m.teclas.huecos[i - 1]!.x + m.teclas.huecos[i - 1]!.ancho,
      ),
    {
      message:
        'Los huecos de las teclas van de izquierda a derecha sin cruzarse.',
    },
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

/**
 * Dónde va la imagen de la tecla sobre el hueco `i`: viene alineada con el primero,
 * así que en los demás se estira o encoge hasta su ancho (más el margen).
 */
export function cajaDeTecla(m: ManifiestoCasete, i: number) {
  const { huecos, margen } = m.teclas;
  const primero = huecos[0]!;
  const hueco = huecos[i] ?? primero;
  const escala = (hueco.ancho + 2 * margen) / (primero.ancho + 2 * margen);
  const { tecla } = m.capas;
  return {
    x: hueco.x - margen + (tecla.x - (primero.x - margen)) * escala,
    y: tecla.y,
    ancho: tecla.ancho * escala,
    alto: tecla.alto,
    centro: hueco.x + hueco.ancho / 2,
  };
}
