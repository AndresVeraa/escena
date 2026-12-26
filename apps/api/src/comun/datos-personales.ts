import { Global, Injectable, Module } from '@nestjs/common';

type Fuente = (usuarioId: string) => Promise<Record<string, unknown>>;

/**
 * Para "Descargar mis datos": cada módulo entrega lo suyo sin que el de cuentas
 * conozca sus tablas. Módulo nuevo con datos de personas, fuente nueva aquí.
 */
@Injectable()
export class DatosPersonales {
  private readonly fuentes: Fuente[] = [];

  agregar(fuente: Fuente): void {
    this.fuentes.push(fuente);
  }

  async de(usuarioId: string): Promise<Record<string, unknown>> {
    const partes: Record<string, unknown>[] = [];
    for (const fuente of this.fuentes) partes.push(await fuente(usuarioId));
    return Object.assign({}, ...partes) as Record<string, unknown>;
  }
}

@Global()
@Module({ providers: [DatosPersonales], exports: [DatosPersonales] })
export class DatosPersonalesModule {}
