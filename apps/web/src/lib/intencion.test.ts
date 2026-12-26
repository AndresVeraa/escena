import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guardarIntencion, tomarIntencion } from './intencion';

const ID = '3f0c1f4e-8a55-4e0e-9a39-0d6a5f6f0a11';
const HORA = 60 * 60 * 1000;

describe('lo que quedó pendiente antes de entrar', () => {
  const datos = new Map<string, string>();
  beforeEach(() => {
    datos.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => datos.set(k, v),
      removeItem: (k: string) => datos.delete(k),
    });
  });

  it('se devuelve una sola vez', () => {
    guardarIntencion({ tipo: 'artistas', id: ID });
    expect(tomarIntencion()).toEqual({ tipo: 'artistas', id: ID });
    expect(tomarIntencion()).toBeNull();
  });

  it('vence en una hora', () => {
    guardarIntencion({ tipo: 'canciones', id: ID }, 0);
    expect(tomarIntencion(HORA + 1)).toBeNull();
  });

  it('ignora lo que no tenga el formato esperado', () => {
    for (const malo of ['{', '{"tipo":"cuentas","id":"x","vence":9e15}']) {
      datos.set('escena:pendiente', malo);
      expect(tomarIntencion()).toBeNull();
    }
  });
});
