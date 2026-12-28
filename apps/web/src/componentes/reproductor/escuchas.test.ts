import { describe, expect, it } from 'vitest';
import { crearContadorEscucha } from './escuchas';
import { modoHls } from './hls';

function sonar(
  c: ReturnType<typeof crearContadorEscucha>,
  de: number,
  a: number,
  duracion: number,
) {
  let veces = 0;
  for (let t = de; t <= a; t += 0.25) if (c.avanzar(t, duracion)) veces += 1;
  return veces;
}

describe('contar escuchas', () => {
  it('cuenta una sola vez, a los 30 segundos de sonido', () => {
    const c = crearContadorEscucha();
    c.reiniciar(0);
    expect(sonar(c, 0, 29, 200)).toBe(0);
    expect(sonar(c, 29, 190, 200)).toBe(1);
  });
  it('en una canción corta, a la mitad', () => {
    const c = crearContadorEscucha();
    c.reiniciar(0);
    expect(sonar(c, 0, 11, 20)).toBe(1);
  });
  it('saltar hacia adelante no suma', () => {
    const c = crearContadorEscucha();
    c.reiniciar(0);
    sonar(c, 0, 5, 200);
    expect(sonar(c, 150, 160, 200)).toBe(0);
  });
});

describe('quién baja la calidad', () => {
  const puede = { canPlayType: () => 'maybe' as const };
  const no = { canPlayType: () => '' as const };
  it('en iPhone, el navegador; en Chrome y Firefox, hls.js', () => {
    expect(modoHls(puede, { ManagedMediaSource: 1 })).toBe('navegador');
    expect(modoHls(puede, {})).toBe('navegador');
    expect(modoHls(puede, { MediaSource: 1 })).toBe('hls.js');
    expect(modoHls(no, { MediaSource: 1 })).toBe('hls.js');
    expect(modoHls(no, {})).toBe('no');
  });
});
