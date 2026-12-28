import { describe, expect, it } from 'vitest';
import { partirEnlaces } from './enlaces';

const urls = (t: string) =>
  partirEnlaces(t)
    .map((x) => x.url)
    .filter(Boolean);

describe('enlaces dentro de un mensaje', () => {
  it('separa el enlace del texto y del punto final', () => {
    expect(partirEnlaces('Mira https://a.com/x?y=1. ¿Te sirve?')).toEqual([
      { texto: 'Mira ', url: null },
      { texto: 'https://a.com/x?y=1', url: 'https://a.com/x?y=1' },
      { texto: '. ¿Te sirve?', url: null },
    ]);
  });
  it.each([
    'http://sin-candado.com',
    'javascript:alert(1)',
    'data:text/html,hola',
    'https://escena.co@malo.com/entrar',
    'https://localhost',
  ])('no vuelve enlace: %s', (t) => {
    expect(urls(t)).toEqual([]);
    expect(
      partirEnlaces(t)
        .map((x) => x.texto)
        .join(''),
    ).toBe(t);
  });
});
