import { describe, expect, it } from 'vitest';
import { combinaciones, relacionContraste } from './contraste.js';
import { colores } from './tokens.js';

describe('relacionContraste', () => {
  it('da 21:1 entre blanco y negro puros', () => {
    expect(relacionContraste('#FFFFFF', '#000000')).toBeCloseTo(21, 1);
  });

  it('coincide con el dato del documento de tokens: #D92323 sobre #EBF3F5 da 4,43:1', () => {
    expect(relacionContraste('#D92323', '#EBF3F5')).toBeCloseTo(4.43, 1);
  });
});

describe('combinaciones de color de Escena', () => {
  it.each(combinaciones)(
    '$uso ($texto sobre $fondo) cumple $minimo:1',
    ({ texto, fondo, minimo }) => {
      expect(
        relacionContraste(colores[texto], colores[fondo]),
      ).toBeGreaterThanOrEqual(minimo);
    },
  );
});
