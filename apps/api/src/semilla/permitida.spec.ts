import { describe, expect, it, vi } from 'vitest';
import type { Almacen } from '../archivos/almacen.js';
import type { BaseDatos } from '../base-datos/base-datos.js';
import type { Entorno } from '../config/entorno.js';
import { semillaPermitida } from './permitida.js';
import { SemillaModule } from './semilla.module.js';

const URL_BASE_DATOS = 'postgresql://a:b@base.example/escena?sslmode=require';

describe('los datos de ejemplo solo van a la base local', () => {
  it.each([
    [{ NODE_ENV: 'development' }, true],
    [{ NODE_ENV: 'production' }, false],
    [{ NODE_ENV: 'test' }, false],
    // A alguien se le olvidó NODE_ENV en el servidor: queda "development".
    [{ NODE_ENV: 'development', URL_BASE_DATOS }, false],
    [{ NODE_ENV: 'production', URL_BASE_DATOS }, false],
  ] as const)('%o: %s', (entorno, permitida) => {
    expect(semillaPermitida(entorno)).toBe(permitida);
  });

  it.each([
    { NODE_ENV: 'production', URL_BASE_DATOS },
    { NODE_ENV: 'development', URL_BASE_DATOS },
  ])('al arrancar con %o, la API ni siquiera consulta la base', async (e) => {
    const select = vi.fn();
    const transaction = vi.fn();
    await new SemillaModule(
      e as Entorno,
      { select, transaction } as unknown as BaseDatos,
      {} as Almacen,
    ).onApplicationBootstrap();
    expect(select).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
});
