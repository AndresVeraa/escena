import { describe, expect, it } from 'vitest';
import { leerEntorno, secretoWorker } from '../src/entorno.ts';

describe('variables de entorno', () => {
  it('en producción no arranca sin el secreto', () => {
    expect(() => leerEntorno({ NODE_ENV: 'production' })).toThrow(
      'SECRETO_WORKER',
    );
    expect(() =>
      leerEntorno({ NODE_ENV: 'production', SECRETO_WORKER: 'corto' }),
    ).toThrow('SECRETO_WORKER');
  });
  it('en desarrollo espera a que la API cree el secreto local', () => {
    const e = leerEntorno({ CARPETA_DATOS: '/no/existe' });
    expect(secretoWorker(e)).toBeNull();
  });
});
