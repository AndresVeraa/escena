import { describe, expect, it } from 'vitest';
import { topeRedondo, variacion } from './estadisticas';

describe('estadísticas del creador', () => {
  it('compara con el periodo anterior', () => {
    expect(variacion({ valor: 118, anterior: 100 })).toBe(18);
    expect(variacion({ valor: 50, anterior: 100 })).toBe(-50);
    expect(variacion({ valor: 3, anterior: 0 })).toBeNull();
    expect(variacion({ valor: 3, anterior: null })).toBeNull();
  });
  it.each([
    [0, 5],
    [7, 10],
    [100, 100],
    [101, 200],
    [4321, 5000],
  ])('el eje de %i llega a %i', (maximo, tope) => {
    expect(topeRedondo(maximo)).toBe(tope);
  });
});
