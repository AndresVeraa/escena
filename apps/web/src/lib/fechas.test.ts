import { describe, expect, it } from 'vitest';
import {
  deColombia,
  enColombia,
  haceCuanto,
  fechaCorta,
  fechaLarga,
  hora,
  proximas,
} from './fechas';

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

describe('día y hora de un formulario', () => {
  it('van y vuelven en hora de Colombia, aunque cambie el día en UTC', () => {
    const iso = enColombia('2027-01-30', '20:00')!;
    expect(new Date(iso).toISOString()).toBe('2027-01-31T01:00:00.000Z');
    expect(deColombia(new Date(iso).toISOString())).toEqual({
      dia: '2027-01-30',
      hora: '20:00',
    });
  });
  it('sin día u hora no hay fecha', () => {
    expect(enColombia('', '20:00')).toBeNull();
    expect(enColombia('2027-01-30', '')).toBeNull();
    expect(enColombia('2027-13-40', '20:00')).toBeNull();
  });
});
