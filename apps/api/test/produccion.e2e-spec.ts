import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import type { BaseDatos } from '../src/base-datos/base-datos.js';
import { ENTORNO, leerEntorno } from '../src/config/entorno.js';
import { BandejaDesarrollo } from '../src/correos/bandeja-desarrollo.js';
import { BandejaController } from '../src/correos/correos.module.js';

const produccion = () =>
  leerEntorno({
    NODE_ENV: 'production',
    WEB_ORIGIN: 'https://escena.example',
    SECRETO_SESIONES: 'x'.repeat(40),
  });

describe('En producción', () => {
  it('la API se niega a arrancar con las piezas locales', async () => {
    const crear = Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ENTORNO)
      .useValue(produccion())
      .compile();
    await expect(crear).rejects.toThrow(/solo para desarrollo/);
  });

  it('la bandeja de correos responde 404', async () => {
    const bandeja = new BandejaDesarrollo({} as BaseDatos);
    await expect(
      new BandejaController(produccion(), bandeja).listar(),
    ).rejects.toThrow(NotFoundException);
  });

  it('exige el secreto de sesiones y nace con el registro cerrado', () => {
    expect(() =>
      leerEntorno({
        NODE_ENV: 'production',
        WEB_ORIGIN: 'https://escena.example',
      }),
    ).toThrow(/SECRETO_SESIONES/);
    expect(produccion().REGISTRO_ABIERTO).toBe(false);
  });
});
