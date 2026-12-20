import { describe, expect, it } from 'vitest';
import {
  _paraPruebas,
  ANGULO_FIN,
  ANGULO_INICIO,
  anguloParaProgreso,
  LARGO_BRAZO,
  PIVOTE_BRAZO,
  progresoParaPunto,
  RADIO_SURCO_EXTERIOR,
  RADIO_SURCO_INTERIOR,
  recortar,
} from './tocadiscos-geometria';

const puntoDeLaAguja = (grados: number) => {
  const r = (grados * Math.PI) / 180;
  return {
    x: PIVOTE_BRAZO.x + LARGO_BRAZO * Math.cos(r),
    y: PIVOTE_BRAZO.y + LARGO_BRAZO * Math.sin(r),
  };
};

describe('geometría del tocadiscos', () => {
  it('al inicio la aguja está en el surco exterior y al final en el interior', () => {
    expect(_paraPruebas.radioDeLaAguja(ANGULO_INICIO)).toBeCloseTo(
      RADIO_SURCO_EXTERIOR,
      1,
    );
    expect(_paraPruebas.radioDeLaAguja(ANGULO_FIN)).toBeCloseTo(
      RADIO_SURCO_INTERIOR,
      1,
    );
    expect(ANGULO_FIN).toBeGreaterThan(ANGULO_INICIO);
  });

  it('el progreso se limita entre 0 y 1', () => {
    expect(anguloParaProgreso(-1)).toBe(ANGULO_INICIO);
    expect(anguloParaProgreso(2)).toBe(ANGULO_FIN);
    expect(anguloParaProgreso(Number.NaN)).toBe(ANGULO_INICIO);
  });

  it('arrastrar la aguja a un punto devuelve el mismo progreso que la puso ahí', () => {
    for (const progreso of [0, 0.25, 0.5, 0.9, 1]) {
      const { x, y } = puntoDeLaAguja(anguloParaProgreso(progreso));
      expect(progresoParaPunto(x, y)).toBeCloseTo(progreso, 3);
    }
  });

  it('arrastrar fuera del disco se queda en los extremos', () => {
    expect(progresoParaPunto(PIVOTE_BRAZO.x + 100, PIVOTE_BRAZO.y)).toBe(0);
    expect(progresoParaPunto(PIVOTE_BRAZO.x - 100, PIVOTE_BRAZO.y - 50)).toBe(
      1,
    );
  });
});

describe('recortar', () => {
  it('deja igual un texto corto y recorta uno largo con puntos suspensivos', () => {
    expect(recortar('Calle Diez', 20)).toBe('Calle Diez');
    expect(recortar('Una canción con un nombre larguísimo', 12)).toBe(
      'Una canción…',
    );
  });
});
