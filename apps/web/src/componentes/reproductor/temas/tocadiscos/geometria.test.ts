import { describe, expect, it } from 'vitest';
import { crearGeometria, recortar } from './geometria';
import { TEMA_TOCADISCOS } from './manifiesto';

const geo = crearGeometria(TEMA_TOCADISCOS);
const { disco } = TEMA_TOCADISCOS;

describe('geometría del tocadiscos (manifiesto real)', () => {
  it('en reposo la aguja queda fuera del disco', () => {
    expect(geo.radioEn(0)).toBeGreaterThan(disco.radio);
    expect(geo.sobreElDisco(0)).toBe(false);
  });

  it('el brazo alcanza el surco exterior y el interior, en ese orden', () => {
    expect(geo.radioEn(geo.anguloInicio)).toBeCloseTo(
      disco.radioSurcoExterior,
      1,
    );
    expect(geo.radioEn(geo.anguloFin)).toBeCloseTo(disco.radioSurcoInterior, 1);
    expect(0).toBeLessThan(geo.anguloBordeDisco);
    expect(geo.anguloBordeDisco).toBeLessThan(geo.anguloInicio);
    expect(geo.anguloInicio).toBeLessThan(geo.anguloFin);
    expect(geo.anguloFin).toBeLessThan(geo.anguloMasCercano);
  });

  it('la aguja avanza del borde al centro a medida que avanza la canción', () => {
    let radioAnterior = Infinity;
    for (let p = 0; p <= 1; p += 0.1) {
      const radio = geo.radioEn(geo.anguloParaProgreso(p));
      expect(radio).toBeLessThan(radioAnterior);
      radioAnterior = radio;
    }
  });

  it('arrastrar la aguja a un punto da el mismo progreso que la puso ahí', () => {
    for (const p of [0, 0.3, 0.75, 1]) {
      const punta = geo.puntaEn(geo.anguloParaProgreso(p));
      expect(
        geo.progresoParaAngulo(geo.anguloParaPunto(punta.x, punta.y)),
      ).toBeCloseTo(p, 3);
    }
  });

  it('arrastrar fuera del recorrido se queda en los extremos', () => {
    const { pivote } = TEMA_TOCADISCOS.brazo;
    expect(geo.anguloParaPunto(pivote.x + 200, pivote.y - 50)).toBe(0);
    expect(
      geo.anguloParaPunto(TEMA_TOCADISCOS.centro.x, TEMA_TOCADISCOS.centro.y),
    ).toBe(geo.anguloFin);
  });
});

describe('recortar', () => {
  it('deja igual un texto corto y recorta uno largo', () => {
    expect(recortar('Calle Diez', 20)).toBe('Calle Diez');
    expect(recortar('Una canción con un nombre larguísimo', 12)).toBe(
      'Una canción…',
    );
  });
});
