import type { FalloMedio } from '@escena/tipos';

/** Algo en el archivo impide usarlo. Se le explica a quien lo subió. */
export class ArchivoInvalido extends Error {
  readonly motivo: FalloMedio;
  constructor(motivo: FalloMedio) {
    super(motivo);
    this.motivo = motivo;
  }
}
