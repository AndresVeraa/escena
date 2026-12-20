import type { Limitador } from './limitador.js';

type Registro = { intentos: number; reiniciaEn: number };

/** Limitador de ventana fija en memoria. Solo para desarrollo y pruebas. */
export class LimitadorEnMemoria implements Limitador {
  readonly persistente = false;
  private readonly registros = new Map<string, Registro>();

  constructor(
    private readonly maximo: number,
    private readonly ventanaMs: number,
    private readonly ahora: () => number = Date.now,
  ) {}

  consumir(clave: string): Promise<boolean> {
    const ahora = this.ahora();
    this.limpiarVencidos(ahora);
    const registro = this.registros.get(clave);
    if (!registro || registro.reiniciaEn <= ahora) {
      this.registros.set(clave, {
        intentos: 1,
        reiniciaEn: ahora + this.ventanaMs,
      });
      return Promise.resolve(true);
    }
    registro.intentos += 1;
    return Promise.resolve(registro.intentos <= this.maximo);
  }

  /** Evita que el mapa crezca sin fin. */
  private limpiarVencidos(ahora: number) {
    if (this.registros.size < 10_000) return;
    for (const [clave, registro] of this.registros) {
      if (registro.reiniciaEn <= ahora) this.registros.delete(clave);
    }
  }
}
