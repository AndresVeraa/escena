import type { Inscripcion, RepositorioListaEspera } from './repositorio.js';

/**
 * Envío simulado mientras no exista la cuenta de Neon: guarda en memoria y se
 * borra al reiniciar. Se reemplaza por la versión con Drizzle y Postgres.
 */
export class RepositorioListaEsperaEnMemoria implements RepositorioListaEspera {
  readonly persistente = false;
  private readonly inscripciones = new Map<string, Inscripcion>();

  guardarSiNoExiste(inscripcion: Inscripcion): Promise<void> {
    if (!this.inscripciones.has(inscripcion.correo)) {
      this.inscripciones.set(inscripcion.correo, inscripcion);
    }
    return Promise.resolve();
  }

  /** Solo para pruebas. */
  todas(): Inscripcion[] {
    return [...this.inscripciones.values()];
  }
}
