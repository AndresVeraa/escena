import { describe, expect, it } from 'vitest';
import { iniciales } from './Avatar';

describe('iniciales', () => {
  it.each([
    ['Camilo Ríos', 'CR'],
    ['Los del Malecón', 'LM'],
    ['oyente-ana', 'OA'],
    ['Ñandú', 'Ñ'],
    ['Artista de ejemplo', 'AE'],
  ])('%s → %s', (nombre, esperado) => expect(iniciales(nombre)).toBe(esperado));
});
