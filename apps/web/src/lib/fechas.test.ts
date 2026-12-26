import { describe, expect, it } from 'vitest';
import { haceCuanto, fechaCorta, fechaLarga, hora, proximas } from './fechas';

describe('fechas en hora de Colombia', () => {
  const iso = '2027-01-30T20:00:00-05:00';

  it('muestra la fecha y la hora de Colombia', () => {
    expect(fechaLarga(iso)).toBe('sábado, 30 de enero de 2027');
    expect(hora(iso)).toMatch(/^8:00\sp\.\s?m\.$/);
    expect(fechaCorta(iso)).toMatch(/^30 ene$/);
  });

  it('deja solo las próximas, en orden', () => {
    const ahora = new Date('2027-01-01T00:00:00-05:00');
    const lista = [
      { id: 'b', fecha: '2027-03-01T20:00:00-05:00' },
      { id: 'pasada', fecha: '2026-12-01T20:00:00-05:00' },
      { id: 'a', fecha: '2027-02-01T20:00:00-05:00' },
    ];
    expect(proximas(lista, ahora).map((f) => f.id)).toEqual(['a', 'b']);
  });
});

describe('haceCuanto', () => {
  const ahora = Date.parse('2026-12-25T12:00:00Z');
  it.each([
    ['2026-12-25T11:59:30Z', 'Ahora'],
    ['2026-12-25T11:55:00Z', 'Hace 5 min'],
    ['2026-12-25T09:30:00Z', 'Hace 2 h'],
    ['2026-12-24T11:00:00Z', 'Hace 1 día'],
    ['2026-12-01T12:00:00Z', '1 dic 2026'],
  ])('%s → %s', (iso, texto) => expect(haceCuanto(iso, ahora)).toBe(texto));
});
