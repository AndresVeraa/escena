import { describe, expect, it } from 'vitest';
import { nivelEn } from './envolvente';

const env = (canales: number[][]) => ({
  version: 1 as const,
  muestrasPorSegundo: 10,
  canales,
});

describe('nivelEn', () => {
  it('interpola entre muestras', () => {
    const [i, d] = nivelEn(
      env([
        [0, 1],
        [0.2, 0.4],
      ]),
      0.05,
    );
    expect(i).toBeCloseTo(0.5);
    expect(d).toBeCloseTo(0.3);
  });

  it('con un solo canal, los dos medidores marcan lo mismo', () => {
    expect(nivelEn(env([[0.4, 0.6]]), 0)).toEqual([0.4, 0.4]);
  });

  it('después del final se queda en la última muestra; antes del inicio, en la primera', () => {
    expect(nivelEn(env([[0.1, 0.7]]), 99)).toEqual([0.7, 0.7]);
    expect(nivelEn(env([[0.1, 0.7]]), -3)).toEqual([0.1, 0.1]);
  });

  it('un tiempo inválido marca cero', () => {
    expect(nivelEn(env([[0.5]]), Number.NaN)).toEqual([0, 0]);
  });
});
