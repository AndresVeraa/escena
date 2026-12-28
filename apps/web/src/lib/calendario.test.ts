import { describe, expect, it } from 'vitest';
import { mesEnPalabras, moverMes, semanasDe } from './calendario';

describe('calendario de la agenda', () => {
  it('las semanas empiezan el lunes', () => {
    // El 1 de enero de 2027 cae viernes.
    const semanas = semanasDe('2027-01');
    expect(semanas[0]).toEqual([
      null,
      null,
      null,
      null,
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(semanas.flat().filter(Boolean)).toHaveLength(31);
    expect(semanas.every((s) => s.length === 7)).toBe(true);
  });
  it('pasa de un año a otro', () => {
    expect(moverMes('2026-12', 1)).toBe('2027-01');
    expect(moverMes('2027-01', -1)).toBe('2026-12');
    expect(mesEnPalabras('2027-01')).toBe('enero de 2027');
  });
});
