import type { Readable } from 'node:stream';

/**
 * Dónde viven el audio y las fotos. Los módulos guardan una referencia en la base y
 * piden su dirección al mostrarla; no saben si es una carpeta local o R2.
 */
export interface Almacen {
  guardar(clave: string, datos: Buffer, tipo: string): Promise<void>;
  /** Dirección de lectura firmada, que vence sola. */
  firmar(clave: string): Promise<string>;
  /**
   * Un pedazo del archivo, para mostrarlo sin entregar su dirección (solo el panel de
   * moderación). null si no existe.
   */
  leer(clave: string, desde: number, hasta?: number): Promise<Trozo | null>;
  /** Dirección para dejar un archivo entero (la usa el worker). */
  firmarEscritura(clave: string, tipo: string): Promise<string>;
  /** Borra todo lo que empieza con ese prefijo ("medios/…/"). */
  borrarCarpeta(prefijo: string): Promise<void>;

  // --- Subidas por partes: el navegador manda cada parte directo al almacén ---
  iniciarSubida(clave: string): Promise<string>;
  /** Sirve solo para esa parte y con ese tamaño exacto. */
  firmarParte(
    clave: string,
    subida: string,
    numero: number,
    tamano: number,
  ): Promise<string>;
  /** Las que ya llegaron, según el almacén (no según el navegador). */
  partes(clave: string, subida: string): Promise<Parte[]>;
  completarSubida(
    clave: string,
    subida: string,
    partes: Parte[],
  ): Promise<void>;
}
/** `hasta` incluido, como en los encabezados Range. */
export type Trozo = { datos: Readable; hasta: number; total: number };
export type Parte = { numero: number; tamano: number; etiqueta: string };
export const ALMACEN = Symbol('ALMACEN');

/** Nombres que genera el sistema: nada de "..", espacios ni rutas absolutas. */
const CLAVE = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*\.[a-z0-9]{2,5}$/;
export const claveValida = (clave: string): boolean =>
  clave.length <= 200 && CLAVE.test(clave);
/** Solo se borran carpetas de un medio, nunca el almacén entero. */
export const prefijoValido = (prefijo: string): boolean =>
  /^medios\/[0-9a-f-]{36}\/$/.test(prefijo);

const HORA = 60 * 60 * 1000;
/** Cuánto dura una dirección: entre 1 y 2 horas. */
export const DURACION_MS = 2 * HORA;

/** Cuánto dura el permiso para subir: alcanza con una conexión lenta. */
export const DURACION_ESCRITURA_MS = HORA;

/**
 * Las firmas empiezan en la hora en punto: durante esa hora la dirección es la misma
 * y el navegador no vuelve a bajar una canción que ya tiene.
 */
export const inicioDeVentana = (ahora = Date.now()): number =>
  Math.floor(ahora / HORA) * HORA;

/** Una referencia que empieza con "/" es un archivo público de la web; no se firma. */
export async function direccionDe(
  almacen: Almacen,
  referencia: string,
): Promise<string> {
  return referencia.startsWith('/') ? referencia : almacen.firmar(referencia);
}
