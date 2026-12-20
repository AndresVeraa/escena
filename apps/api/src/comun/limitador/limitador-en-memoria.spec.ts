import { LimitadorEnMemoria } from './limitador-en-memoria.js';

describe('LimitadorEnMemoria', () => {
  it('permite hasta el máximo y bloquea el siguiente intento', async () => {
    const limitador = new LimitadorEnMemoria(2, 60_000, () => 0);
    expect(await limitador.consumir('ip')).toBe(true);
    expect(await limitador.consumir('ip')).toBe(true);
    expect(await limitador.consumir('ip')).toBe(false);
  });

  it('cuenta cada clave por separado', async () => {
    const limitador = new LimitadorEnMemoria(1, 60_000, () => 0);
    expect(await limitador.consumir('a')).toBe(true);
    expect(await limitador.consumir('b')).toBe(true);
    expect(await limitador.consumir('a')).toBe(false);
  });

  it('vuelve a permitir cuando termina la ventana', async () => {
    let ahora = 0;
    const limitador = new LimitadorEnMemoria(1, 1_000, () => ahora);
    expect(await limitador.consumir('ip')).toBe(true);
    expect(await limitador.consumir('ip')).toBe(false);
    ahora = 1_000;
    expect(await limitador.consumir('ip')).toBe(true);
  });
});
