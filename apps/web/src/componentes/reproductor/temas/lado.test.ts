import { describe, expect, it } from 'vitest';
import { crearLado, dividirEnLados } from './lado';

// El EP de ejemplo "Entre ríos": 44 + 45 + 38 = 127 segundos.
const lado = crearLado([
  { id: 'atardecer', duracionSegundos: 44 },
  { id: 'calle', duracionSegundos: 45 },
  { id: 'brisa', duracionSegundos: 38 },
]);

describe('lado del disco', () => {
  it('suma las duraciones y ubica cada canción según su duración', () => {
    expect(lado.total).toBe(127);
    expect(lado.inicios).toEqual([0, 44 / 127, 89 / 127]);
  });

  it('dibuja un anillo antes de cada canción menos la primera', () => {
    expect(lado.anillos).toEqual([44 / 127, 89 / 127]);
  });

  it('el avance de una canción se traduce en el avance de todo el lado', () => {
    expect(lado.progreso(0, 0)).toBe(0);
    expect(lado.progreso(1, 10)).toBeCloseTo(54 / 127, 10);
    expect(lado.progreso(2, 38)).toBe(1);
  });

  it('el final de una canción y el inicio de la siguiente son el mismo punto', () => {
    expect(lado.progreso(0, 44)).toBeCloseTo(lado.progreso(1, 0), 10);
  });

  it('no se sale de la canción si el audio dura un poco más de lo declarado', () => {
    expect(lado.progreso(0, 46)).toBeCloseTo(lado.progreso(0, 44), 10);
  });

  it('desde una posición del lado encuentra la canción y el segundo', () => {
    expect(lado.pistaEn(0)).toEqual({ indice: 0, segundos: 0 });
    const enLaSegunda = lado.pistaEn(54 / 127);
    expect(enLaSegunda.indice).toBe(1);
    expect(enLaSegunda.segundos).toBeCloseTo(10, 6);
    expect(lado.pistaEn(1)).toEqual({ indice: 2, segundos: 38 });
  });

  it('ida y vuelta: canción y segundo → posición → la misma canción y segundo', () => {
    for (const [indice, segundos] of [
      [0, 12],
      [1, 30],
      [2, 5],
    ] as const) {
      const r = lado.pistaEn(lado.progreso(indice, segundos));
      expect(r.indice).toBe(indice);
      expect(r.segundos).toBeCloseTo(segundos, 6);
    }
  });

  it('un sencillo de una canción no tiene anillos', () => {
    const sencillo = crearLado([{ id: 'a', duracionSegundos: 200 }]);
    expect(sencillo.anillos).toEqual([]);
    expect(sencillo.progreso(0, 100)).toBe(0.5);
  });

  it('sin canciones no falla', () => {
    const vacio = crearLado([]);
    expect(vacio.progreso(0, 10)).toBe(0);
    expect(vacio.pistaEn(0.5).indice).toBe(-1);
  });
});

describe('dividirEnLados', () => {
  const pistas = (...duraciones: number[]) =>
    duraciones.map((d, i) => ({ id: `p${i}`, duracionSegundos: d }));

  it('con un lado, todo va junto', () => {
    expect(dividirEnLados(pistas(10, 20, 30), 1)).toEqual([pistas(10, 20, 30)]);
  });

  it('corta entre canciones donde los lados quedan más parejos', () => {
    const [a, b] = dividirEnLados(pistas(100, 100, 100, 300), 2);
    expect(a!.map((p) => p.id)).toEqual(['p0', 'p1', 'p2']);
    expect(b!.map((p) => p.id)).toEqual(['p3']);
  });

  it('nunca deja un lado vacío', () => {
    const [a, b] = dividirEnLados(pistas(500, 10), 2);
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
  });

  it('una sola canción va en un solo lado', () => {
    expect(dividirEnLados(pistas(200), 2)).toHaveLength(1);
  });
});
