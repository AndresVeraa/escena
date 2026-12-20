import type { TipoLanzamiento } from '@escena/tipos';
import type { CancionEnCola } from '../ReproductorProvider';
import { crearLado, dividirEnLados, type Lado } from './lado';

/**
 * Contrato común de los temas del reproductor (docs/temas-del-reproductor.md, sección 1).
 *
 * Todos los temas comparten el mismo audio y la misma lógica de lanzamientos. Un tema
 * no toca el audio: recibe en cada fotograma un **pedido** del reproductor, mueve su
 * aparato hacia él con un motor físico propio y avisa cuando está **listo para sonar**.
 *
 * Las acciones del contrato no son llamadas sueltas: salen de cómo cambia el pedido.
 * Así, si llega otra orden a mitad de un movimiento, el motor sale desde donde está.
 *
 * | Acción del contrato          | Cómo llega en el pedido                                  |
 * | ---------------------------- | -------------------------------------------------------- |
 * | cargar lanzamiento           | `soporteId` pasa de null a un lanzamiento                |
 * | ir a canción                 | `progreso` (o `lado`) salta dentro del mismo soporte      |
 * | siguiente / anterior         | igual, hacia adelante o hacia atrás                       |
 * | reproducir / pausar / reanudar | `modo` pasa a "sonando" o a "pausa"                     |
 * | cambiar de soporte           | `soporteId` cambia a otro lanzamiento                     |
 * | fin de la cola               | `modo` pasa a "detenido"                                 |
 *
 * Cada salto que haga esperar al sonido llega con `espera.pendiente`; el tema responde
 * con el evento "listo" y ese mismo id. Si no avisa en 4 segundos, suena igual.
 */

export type ModoAparato = 'sonando' | 'pausa' | 'detenido';
export type Espera = { id: number; pendiente: boolean };

/** Lo que el reproductor pide al aparato. Es igual para todos los temas. */
export type Pedido = {
  /** "sonando": la persona quiere escuchar (aunque el sonido aún espere al aparato). */
  modo: ModoAparato;
  /** Soporte (disco, casete…) que debe estar puesto: el lanzamiento de la canción. */
  soporteId: string | null;
  /** Lado del soporte (0 = A, 1 = B). */
  lado: number;
  /** Avance dentro de ese lado, de 0 a 1 (todas sus canciones, no solo la actual). */
  progreso: number;
  /** Momento de la pausa (reloj de pared, ms). */
  pausadoDesde: number | null;
  /** El reproductor espera a que el aparato esté listo para sonar. */
  espera: Espera;
};

export type EventoTema =
  /** El aparato llegó: si `esperaId` no es null, el reproductor puede sonar. */
  | { tipo: 'listo'; esperaId: number | null }
  /** Un sonido corto del aparato (crujido de la aguja, golpe de una tecla). */
  | { tipo: 'sonido'; sonido: string };

/** Motor físico de un tema: funciones puras, sin dibujar nada. */
export type MotorTema<Estado, Objetivo extends Pedido> = {
  /** Estado ya acomodado: al abrir el reproductor y siempre con "reducir movimiento". */
  instantaneo: (objetivo: Objetivo, ahora: number) => Estado;
  /** Un fotograma: desde el estado anterior, hacia el objetivo. */
  avanzar: (
    previo: Estado,
    objetivo: Objetivo,
    dt: number,
    ahora: number,
  ) => { estado: Estado; eventos: EventoTema[] };
  /** Nada se movió en este fotograma. */
  quieto: (estado: Estado) => boolean;
  /** Soporte que se ve en escena (durante un cambio, todavía el que sale). */
  soporteEnEscena: (estado: Estado) => string | null;
  /** Sonidos continuos de este momento (la cinta corriendo al adelantar). */
  bucles?: (estado: Estado) => readonly string[];
};

/** Un sonido de efecto del tema: archivo, volumen respecto a la música y si se repite. */
export type SonidoTema = { url: string; volumen: number; bucle?: boolean };

/** El soporte de una canción es su lanzamiento (el id solo es único dentro de su artista). */
export const claveSoporte = (c: CancionEnCola) =>
  `${c.artista.slug}/${c.lanzamiento.id}`;

/** Dónde cae una canción en el soporte de su lanzamiento, según cuántos lados use el tema. */
export type Ubicacion = {
  clave: string;
  tipo: TipoLanzamiento;
  lados: Lado[];
  /** Lado de la canción (0 = A). */
  lado: number;
  /** Posición de la canción dentro de su lado. */
  indiceEnLado: number;
  /** Posición de la canción en el lanzamiento. */
  indice: number;
};

export function ubicar(
  c: CancionEnCola,
  ladosPorTipo: (tipo: TipoLanzamiento) => 1 | 2,
): Ubicacion {
  const { pistas, tipo } = c.lanzamiento;
  const partes = dividirEnLados(pistas, ladosPorTipo(tipo));
  const indice = pistas.findIndex((p) => p.id === c.id);
  let lado = 0;
  let indiceEnLado = -1;
  partes.forEach((parte, l) => {
    const i = parte.findIndex((p) => p.id === c.id);
    if (i >= 0) {
      lado = l;
      indiceEnLado = i;
    }
  });
  return {
    clave: claveSoporte(c),
    tipo,
    lados: partes.map((parte) => crearLado(parte)),
    lado,
    indiceEnLado,
    indice,
  };
}

/** Canción del soporte en `lado` y `progreso`, si está en la cola (por ejemplo, al soltar el brazo). */
export function cancionEn(
  cola: readonly CancionEnCola[],
  actual: CancionEnCola,
  u: Ubicacion,
  lado: number,
  progreso: number,
): { indiceEnCola: number; segundos: number } | null {
  const { indice, segundos } = u.lados[lado]?.pistaEn(progreso) ?? {
    indice: -1,
    segundos: 0,
  };
  if (indice < 0) return null;
  const partes = dividirEnLados(
    actual.lanzamiento.pistas,
    u.lados.length as 1 | 2,
  );
  const id = partes[lado]?.[indice]?.id;
  const indiceEnCola = cola.findIndex(
    (c) => c.id === id && claveSoporte(c) === u.clave,
  );
  return indiceEnCola >= 0 ? { indiceEnCola, segundos } : null;
}
