import { Controller, Get, Module, NotFoundException } from '@nestjs/common';
import type { BaseDatos } from '../src/base-datos/base-datos.js';
import { abrirBaseLocal } from '../src/base-datos/base-datos.js';
import { AlmacenLocal } from '../src/archivos/almacen-local.js';
import { AlmacenR2 } from '../src/archivos/almacen-r2.js';
import { crearAlmacen } from '../src/archivos/archivos.module.js';
import { Publica } from '../src/comun/publica.decorator.js';
import { leerEntorno, type Entorno } from '../src/config/entorno.js';
import { BandejaDesarrollo } from '../src/correos/bandeja-desarrollo.js';
import { BandejaController } from '../src/correos/correos.module.js';
import { crearApp } from './ayudas.js';

const COMPLETO = {
  NODE_ENV: 'production',
  WEB_ORIGIN: 'https://escena.example',
  SECRETO_SESIONES: 'x'.repeat(40),
  SECRETO_WORKER: 'w'.repeat(40),
  URL_BASE_DATOS: 'postgres://app:clave@base.example/escena?sslmode=require',
  R2_CUENTA: 'a'.repeat(32),
  R2_CLAVE_ID: 'b'.repeat(32),
  R2_CLAVE_SECRETA: 'c'.repeat(64),
  R2_BUCKET: 'escena-archivos',
  RESEND_CLAVE: 're_prueba',
  CORREO_REMITENTE: 'Escena <hola@escena.example>',
};

@Controller('falla')
class ControladorQueFalla {
  @Publica()
  @Get()
  fallar(): never {
    throw new Error('Failed query… params: ana@correo.com');
  }
}
@Module({ controllers: [ControladorQueFalla] })
class ModuloQueFalla {}

describe('En producción', () => {
  it('no arranca si falta algún servicio, y dice cuál sin mostrar valores', () => {
    expect(() => leerEntorno(COMPLETO)).not.toThrow();
    for (const variable of [
      'SECRETO_SESIONES',
      'URL_BASE_DATOS',
      'R2_CLAVE_SECRETA',
      'R2_BUCKET',
      'RESEND_CLAVE',
      'CORREO_REMITENTE',
    ])
      expect(() => leerEntorno({ ...COMPLETO, [variable]: undefined })).toThrow(
        variable,
      );
    const error = (() => {
      try {
        leerEntorno({ ...COMPLETO, URL_BASE_DATOS: 'http://u:secreta@x' });
      } catch (e) {
        return String(e);
      }
    })();
    expect(error).toContain('URL_BASE_DATOS');
    expect(error).not.toContain('secreta');
  });

  it('la base exige conexión cifrada y directa', () => {
    const con = (URL_BASE_DATOS: string) => () =>
      leerEntorno({ ...COMPLETO, URL_BASE_DATOS });
    const base = 'postgres://app:clave@ep-rio-1';
    expect(con(`${base}.neon.tech/e?sslmode=verify-full`)).not.toThrow();
    for (const mala of [
      `${base}.neon.tech/e`,
      `${base}.neon.tech/e?sslmode=disable`,
      `${base}.neon.tech/e?sslmode=require&uselibpqcompat=true`,
      `${base}-pooler.neon.tech/e?sslmode=require`,
    ])
      expect(con(mala)).toThrow('URL_BASE_DATOS');
  });

  it('en desarrollo, un servicio a medias tampoco arranca', () => {
    expect(() =>
      leerEntorno({
        WEB_ORIGIN: 'http://localhost:3000',
        R2_BUCKET: 'escena-archivos',
      }),
    ).toThrow(/R2_CLAVE_SECRETA/);
  });

  it('las piezas locales se niegan a funcionar', () => {
    const { R2_BUCKET: _, ...sinR2 } = leerEntorno(COMPLETO);
    expect(() => abrirBaseLocal(sinR2 as Entorno)).toThrow(
      /solo para desarrollo/,
    );
    expect(() => crearAlmacen(sinR2 as Entorno, 'x')).toThrow(
      /solo para desarrollo/,
    );
    expect(crearAlmacen(leerEntorno(COMPLETO), 'x')).toBeInstanceOf(AlmacenR2);
  });

  it('la bandeja de correos responde 404', async () => {
    const bandeja = new BandejaDesarrollo({} as BaseDatos);
    await expect(
      new BandejaController(leerEntorno(COMPLETO), bandeja).listar(),
    ).rejects.toThrow(NotFoundException);
  });

  it('nace con el registro cerrado y sin cuentas de menores', () => {
    const { REGISTRO_ABIERTO, REGISTRO_MENORES } = leerEntorno(COMPLETO);
    expect(REGISTRO_ABIERTO).toBe('no');
    expect(REGISTRO_MENORES).toBe(false);
  });

  it('un error inesperado responde algo genérico y no deja datos en el registro', async () => {
    const escrito: string[] = [];
    const espia = vi.spyOn(process.stderr, 'write').mockImplementation((t) => {
      escrito.push(String(t));
      return true;
    });
    const p = await crearApp({}, [ModuloQueFalla]);
    const r = await p.pedir('get', '/falla').expect(500);
    await p.cerrar();
    espia.mockRestore();
    expect(r.body).toEqual({
      statusCode: 500,
      message: 'Algo salió mal de nuestro lado.',
    });
    expect(escrito.join('')).not.toContain('ana@correo.com');
  });

  it('los archivos locales no se sirven si el almacén es R2', () => {
    expect(crearAlmacen(leerEntorno(COMPLETO), 'x')).not.toBeInstanceOf(
      AlmacenLocal,
    );
  });
});
