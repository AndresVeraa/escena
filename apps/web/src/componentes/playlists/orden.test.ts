import { describe, expect, it } from 'vitest';
import { mezclar, mover } from './orden';

describe('orden de una playlist', () => {
  it('mueve hacia abajo y hacia arriba sin cambiar la lista original', () => {
    const lista = ['a', 'b', 'c', 'd'];
    expect(mover(lista, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(mover(lista, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(lista).toEqual(['a', 'b', 'c', 'd']);
    expect(mover(lista, 9, 0)).toBe(lista);
  });

  it('mezclar conserva las mismas canciones', () => {
    expect(mezclar(['a', 'b', 'c'], () => 0)).toEqual(['b', 'c', 'a']);
    expect(mezclar(['a', 'b', 'c']).sort()).toEqual(['a', 'b', 'c']);
  });
});
