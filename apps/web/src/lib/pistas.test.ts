import { describe, expect, it } from 'vitest';
import { leerPistas } from './pistas';

describe('lista de canciones de un set', () => {
  it('lee minutos, horas y guiones de varios tipos', () => {
    expect(
      leerPistas(
        '00:00 Intro - Catumare\n\n07:15 – Resonancia del valle – Catumare\n1:22:45 Pulso - Elena Mar',
      ),
    ).toEqual({
      mala: null,
      pistas: [
        { desde: 0, titulo: 'Intro', artista: 'Catumare' },
        { desde: 435, titulo: 'Resonancia del valle', artista: 'Catumare' },
        { desde: 4965, titulo: 'Pulso', artista: 'Elena Mar' },
      ],
    });
  });
  it('dice qué línea no entiende', () => {
    expect(leerPistas('00:00 Intro - Catumare\nsin minuto').mala).toBe(
      'sin minuto',
    );
    expect(leerPistas('00:00 Falta el artista').mala).toBe(
      '00:00 Falta el artista',
    );
  });
});
