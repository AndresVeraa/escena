import { describe, expect, it } from 'vitest';
import {
  cuentaDelContador,
  giro,
  posicionEnCinta,
  radios,
  rodillos,
  VUELTAS_EJE_SONANDO,
  VUELTAS_MAXIMAS_BOBINANDO,
} from './cinta';

const rollo = { eje: 0.4, lleno: 1 };

describe('rollos de cinta', () => {
  it('al inicio del lado A toda la cinta está en el carrete izquierdo', () => {
    expect(radios(0, rollo)).toEqual({ izquierdo: 1, derecho: 0.4 });
    expect(radios(1, rollo)).toEqual({ izquierdo: 0.4, derecho: 1 });
  });

  it('la cantidad de cinta (el área) se conserva', () => {
    for (const x of [0.1, 0.37, 0.8]) {
      const { izquierdo, derecho } = radios(x, rollo);
      expect(izquierdo ** 2 + derecho ** 2).toBeCloseTo(1 + 0.16, 10);
    }
  });

  it('el lado B corre al revés (auto-reverse)', () => {
    expect(posicionEnCinta(0, 0.25)).toBe(0.25);
    expect(posicionEnCinta(1, 0.25)).toBe(0.75);
  });
});

describe('giro de los carretes', () => {
  const duracion = 120;
  const dt = 1 / 60;
  const dx = dt / duracion; // velocidad de reproducción

  it('el carrete vacío gira rápido y el lleno lento', () => {
    const g = giro(dx, dt, duracion, rollo, 0);
    // Derecho vacío (radio del eje): VUELTAS_EJE_SONANDO por segundo.
    expect(Math.abs(g.derecho) / dt / 360).toBeCloseTo(VUELTAS_EJE_SONANDO, 5);
    expect(Math.abs(g.izquierdo)).toBeCloseTo(Math.abs(g.derecho) * 0.4, 5);
  });

  it('a mitad del lado los dos giran igual, y al final se invierten', () => {
    const mitad = giro(dx, dt, duracion, rollo, 0.5);
    expect(mitad.izquierdo).toBeCloseTo(mitad.derecho, 10);
    const final = giro(dx, dt, duracion, rollo, 1);
    expect(Math.abs(final.izquierdo)).toBeGreaterThan(Math.abs(final.derecho));
  });

  it('la velocidad no depende de cuánto dura el lado', () => {
    const corto = giro(dt / 60, dt, 60, rollo, 0);
    const largo = giro(dt / 1800, dt, 1800, rollo, 0);
    expect(corto.derecho).toBeCloseTo(largo.derecho, 8);
  });

  it('hacia la derecha gira contra el reloj; al retroceder, al revés', () => {
    expect(giro(dx, dt, duracion, rollo, 0.3).derecho).toBeLessThan(0);
    expect(giro(-dx, dt, duracion, rollo, 0.3).derecho).toBeGreaterThan(0);
  });

  it('al bobinar, el dibujo no pasa del tope de vueltas', () => {
    const g = giro(0.5, dt, duracion, rollo, 0);
    expect(Math.abs(g.derecho)).toBeCloseTo(
      VUELTAS_MAXIMAS_BOBINANDO * 360 * dt,
      8,
    );
  });
});

describe('contador mecánico', () => {
  it('empieza en cero y crece con la cinta', () => {
    expect(cuentaDelContador(0, 600, rollo)).toBe(0);
    const a = cuentaDelContador(0.3, 600, rollo);
    const b = cuentaDelContador(0.6, 600, rollo);
    expect(b).toBeGreaterThan(a);
  });

  it('al final del lado marca las vueltas del carrete derecho', () => {
    // Integrando el giro fotograma a fotograma se llega a la misma cuenta.
    const duracion = 300;
    let vueltas = 0;
    const pasos = 30_000;
    for (let i = 0; i < pasos; i++) {
      const x = i / pasos;
      vueltas +=
        Math.abs(
          giro(1 / pasos, duracion / pasos, duracion, rollo, x).derecho,
        ) / 360;
    }
    expect(cuentaDelContador(1, duracion, rollo)).toBeCloseTo(vueltas, 0);
  });

  it('no avanza parejo: la primera mitad del lado cuenta más que la segunda', () => {
    const mitad = cuentaDelContador(0.5, 600, rollo);
    const total = cuentaDelContador(1, 600, rollo);
    expect(mitad).toBeGreaterThan(total - mitad);
  });
});

describe('rodillos del contador', () => {
  it('muestra cada cifra en su rodillo', () => {
    expect(rodillos(123)).toEqual([1, 2, 3]);
  });

  it('las decenas solo ruedan mientras las unidades pasan del 9 al 0', () => {
    const [, decenas] = rodillos(19.5);
    expect(decenas).toBeCloseTo(1.5);
    expect(rodillos(15.5)[1]).toBe(1);
  });

  it('las centenas ruedan junto con las decenas al pasar de 099 a 100', () => {
    const [centenas, decenas] = rodillos(99.25);
    expect(centenas).toBeCloseTo(0.25);
    expect(decenas).toBeCloseTo(9.25);
  });

  it('después de 999 vuelve a 000', () => {
    expect(rodillos(1003)).toEqual([0, 0, 3]);
  });
});
