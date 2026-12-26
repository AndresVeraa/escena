/**
 * Dónde viven el audio y las fotos. Los módulos guardan una referencia en la base y
 * piden su dirección al mostrarla; no saben si es una carpeta local o R2.
 */
export interface Almacen {
  guardar(clave: string, datos: Buffer, tipo: string): Promise<void>;
  /** Dirección de lectura firmada, que vence sola. */
  firmar(clave: string): Promise<string>;
}
export const ALMACEN = Symbol('ALMACEN');

/** Nombres que genera el sistema: nada de "..", espacios ni rutas absolutas. */
const CLAVE = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*\.[a-z0-9]{2,5}$/;
export const claveValida = (clave: string): boolean =>
  clave.length <= 200 && CLAVE.test(clave);

const HORA = 60 * 60 * 1000;
/** Cuánto dura una dirección: entre 1 y 2 horas. */
export const DURACION_MS = 2 * HORA;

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
