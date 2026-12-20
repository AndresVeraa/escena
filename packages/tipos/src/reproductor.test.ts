import { describe, expect, it } from 'vitest';
import { envolventeSchema } from './reproductor.js';

const valida = {
  version: 1,
  muestrasPorSegundo: 20,
  canales: [
    [0, 0.5, 0.71],
    [0, 0.4, 1],
  ],
};

describe('envolventeSchema', () => {
  it('acepta uno o dos canales del mismo largo', () => {
    expect(envolventeSchema.safeParse(valida).success).toBe(true);
    expect(
      envolventeSchema.safeParse({ ...valida, canales: [[0.1, 0.2]] }).success,
    ).toBe(true);
  });

  it('rechaza valores fuera de la escala de la aguja', () => {
    expect(
      envolventeSchema.safeParse({ ...valida, canales: [[0, 1.2]] }).success,
    ).toBe(false);
  });

  it('rechaza canales de distinto largo, más de dos canales y campos extra', () => {
    expect(
      envolventeSchema.safeParse({ ...valida, canales: [[0], [0, 1]] }).success,
    ).toBe(false);
    expect(
      envolventeSchema.safeParse({ ...valida, canales: [[0], [0], [0]] })
        .success,
    ).toBe(false);
    expect(envolventeSchema.safeParse({ ...valida, extra: 1 }).success).toBe(
      false,
    );
  });

  it('rechaza un muestreo fuera de rango', () => {
    expect(
      envolventeSchema.safeParse({ ...valida, muestrasPorSegundo: 1000 })
        .success,
    ).toBe(false);
  });
});
