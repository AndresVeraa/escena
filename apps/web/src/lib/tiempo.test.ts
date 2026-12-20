import { describe, expect, it } from 'vitest';
import { formatearTiempo, tiempoEnPalabras } from './tiempo';

describe('formatearTiempo', () => {
  it.each([
    [0, '0:00'],
    [5, '0:05'],
    [84, '1:24'],
    [228.9, '3:48'],
    [3725, '1:02:05'],
    [Number.NaN, '0:00'],
    [-3, '0:00'],
  ])('%s → %s', (s, esperado) => expect(formatearTiempo(s)).toBe(esperado));
});

describe('tiempoEnPalabras', () => {
  it.each([
    [0, '0 segundos'],
    [1, '1 segundo'],
    [60, '1 minuto'],
    [84, '1 minuto 24 segundos'],
    [125, '2 minutos 5 segundos'],
  ])('%s → %s', (s, esperado) => expect(tiempoEnPalabras(s)).toBe(esperado));
});
