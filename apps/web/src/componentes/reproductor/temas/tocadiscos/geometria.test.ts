import { describe, expect, it } from 'vitest';
import { crearGeometria, recortar } from './geometria';
import { TEMA_TOCADISCOS } from './manifiesto';

const geo = crearGeometria(TEMA_TOCADISCOS);

describe.each(['12', '7'] as const)(
  'geometría del disco de %s pulgadas (manifiesto real)',
  (formato) => {
    const g = geo.formatos[formato];
    const disco = TEMA_TOCADISCOS.discos[formato];

    it('en reposo la aguja queda fuera del disco', () => {
      expect(geo.radioEn(0)).toBeGreaterThan(disco.radio);
      expect(g.sobreElDisco(0)).toBe(false);
    });

    it('el brazo alcanza el surco exterior y el interior, en ese orden', () => {
      expect(geo.radioEn(g.anguloInicio)).toBeCloseTo(
        disco.radioSurcoExterior,
        1,
      );
      expect(geo.radioEn(g.anguloFin)).toBeCloseTo(disco.radioSurcoInterior, 1);
      expect(0).toBeLessThan(g.anguloBordeDisco);
      expect(g.anguloBordeDisco).toBeLessThan(g.anguloInicio);
      expect(g.anguloInicio).toBeLessThan(g.anguloFin);
      expect(g.anguloFin).toBeLessThan(geo.anguloMasCercano);
    });

    it('la aguja avanza del borde al centro a medida que avanza la canción', () => {
      let radioAnterior = Infinity;
      for (let p = 0; p <= 1; p += 0.1) {
        const radio = geo.radioEn(g.anguloParaProgreso(p));
        expect(radio).toBeLessThan(radioAnterior);
        radioAnterior = radio;
      }
    });

    it('arrastrar la aguja a un punto da el mismo progreso que la puso ahí', () => {
      for (const p of [0, 0.3, 0.75, 1]) {
        const punta = geo.puntaEn(g.anguloParaProgreso(p));
        expect(
          g.progresoParaAngulo(g.anguloParaPunto(punta.x, punta.y)),
        ).toBeCloseTo(p, 3);
      }
    });

    it('arrastrar fuera del recorrido se queda en los extremos', () => {
      const { pivote } = TEMA_TOCADISCOS.brazo;
      expect(g.anguloParaPunto(pivote.x + 200, pivote.y - 50)).toBe(0);
      expect(
        g.anguloParaPunto(TEMA_TOCADISCOS.centro.x, TEMA_TOCADISCOS.centro.y),
      ).toBe(g.anguloFin);
    });
  },
);

describe('los dos tamaños de disco', () => {
  it('el de 7 pulgadas gira a 45 rpm y el de 12 a 33⅓', () => {
    expect(geo.formatos['7'].vueltasPorSegundo * 60).toBeCloseTo(45, 5);
    expect(geo.formatos['12'].vueltasPorSegundo * 60).toBeCloseTo(100 / 3, 5);
  });

  it('el borde del de 7 queda más adentro: el brazo debe girar más para tocarlo', () => {
    expect(geo.formatos['7'].anguloBordeDisco).toBeGreaterThan(
      geo.formatos['12'].anguloBordeDisco,
    );
    expect(geo.formatos['7'].anguloInicio).toBeGreaterThan(
      geo.formatos['12'].anguloInicio,
    );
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
