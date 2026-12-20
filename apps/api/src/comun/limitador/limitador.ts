/**
 * Cuenta intentos por clave (por ejemplo, una IP) dentro de una ventana de tiempo.
 * Hoy solo existe la versión en memoria, válida SOLO para desarrollo: con varias
 * instancias o tras un reinicio, el conteo se pierde. Antes de publicar, se cambia
 * por una versión en Redis o Postgres que cumpla esta misma interfaz.
 */
export interface Limitador {
  /** Registra un intento. Devuelve false si la clave ya superó el límite. */
  consumir(clave: string): Promise<boolean>;
  /** true si guarda el conteo fuera del proceso (Redis o Postgres). */
  readonly persistente: boolean;
}

export const LIMITADOR_LISTA_ESPERA = Symbol('LIMITADOR_LISTA_ESPERA');
