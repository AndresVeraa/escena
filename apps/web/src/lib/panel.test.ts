import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('404');
  },
  redirect: (a: string) => {
    throw new Error(`a ${a}`);
  },
}));
const leerSesion = vi.fn();
const pedirApi = vi.fn();
vi.mock('./servidor', () => ({ leerSesion, pedirApi }));
const { pedirPanel } = await import('./panel');

const cuenta = (equipo: unknown, activa = true) => ({
  cuenta: { nombreUsuario: 'x', activa, equipo },
});
const pedir = (soloAdministracion = false) =>
  pedirPanel('/panel', z.string(), { soloAdministracion });

describe('entrada al panel de moderación', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    pedirApi.mockResolvedValue('datos');
  });

  it.each([
    ['sin sesión, a entrar', { cuenta: null }, 'a /entrar?volver=/moderacion'],
    ['una cuenta cualquiera ve un 404', cuenta(null), '404'],
    [
      'una cuenta suspendida ve un 404',
      cuenta({ rol: 'moderador', dosPasos: true }, false),
      '404',
    ],
    [
      'sin dos pasos, a activarlos',
      cuenta({ rol: 'moderador', dosPasos: false }),
      'a /moderacion/dos-pasos',
    ],
  ])('%s', async (_, sesion, destino) => {
    leerSesion.mockResolvedValue(sesion);
    await expect(pedir()).rejects.toThrow(destino);
    expect(pedirApi).not.toHaveBeenCalled();
  });

  it('lo de administración no se le pide a la API si solo modera', async () => {
    leerSesion.mockResolvedValue(cuenta({ rol: 'moderador', dosPasos: true }));
    await expect(pedir(true)).rejects.toThrow('404');
    expect(pedirApi).not.toHaveBeenCalled();
    expect(await pedir()).toBe('datos');
  });

  it('si entró hace mucho, le pide entrar otra vez', async () => {
    leerSesion.mockResolvedValue(
      cuenta({ rol: 'administrador', dosPasos: true }),
    );
    pedirApi.mockResolvedValue(null);
    await expect(pedir()).rejects.toThrow('a /moderacion/entrar');
  });
});
