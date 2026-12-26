import { describe, expect, it } from 'vitest';
import { elegirFuente } from './calidad';

const cancion = { audioUrl: '/a.m4a', sinPerdidaUrl: '/a.flac' };
const hifi = { calidad: 'sin-perdida', soloWifi: true } as const;

describe('elegirFuente', () => {
  it('por defecto suena en calidad alta', () => {
    expect(
      elegirFuente(cancion, { calidad: 'alta', soloWifi: false }, 'wifi', true),
    ).toEqual({ url: '/a.m4a', sinPerdida: false });
  });

  it('con "Solo con wifi", sin pérdida únicamente si consta que hay wifi', () => {
    expect(elegirFuente(cancion, hifi, 'wifi', true).sinPerdida).toBe(true);
    expect(elegirFuente(cancion, hifi, 'datos', true).sinPerdida).toBe(false);
    expect(elegirFuente(cancion, hifi, 'desconocida', true).sinPerdida).toBe(
      false,
    );
    expect(
      elegirFuente(cancion, { ...hifi, soloWifi: false }, 'datos', true).url,
    ).toBe('/a.flac');
  });

  it('sin archivo FLAC, o si el navegador no lo reproduce, calidad alta', () => {
    expect(
      elegirFuente({ ...cancion, sinPerdidaUrl: null }, hifi, 'wifi', true).url,
    ).toBe('/a.m4a');
    expect(elegirFuente(cancion, hifi, 'wifi', false).url).toBe('/a.m4a');
  });
});
