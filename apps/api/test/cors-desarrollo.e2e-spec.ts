import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { ENTORNO, leerEntorno } from '../src/config/entorno.js';
import { configurarApp } from '../src/configurar-app.js';

describe('CORS con un celular de la red local (solo desarrollo)', () => {
  let app: NestExpressApplication;
  const CELULAR = 'http://192.168.1.50:3000';

  beforeAll(async () => {
    const entorno = leerEntorno({
      NODE_ENV: 'development',
      WEB_ORIGIN: 'http://localhost:3000',
      ORIGENES_DESARROLLO: CELULAR,
      CARPETA_DATOS: 'memoria',
    });
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ENTORNO)
      .useValue(entorno)
      .compile();
    app = modulo.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    configurarApp(app, entorno);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const preguntar = (origen: string) =>
    request(app.getHttpServer())
      .options('/lista-espera')
      .set('Origin', origen)
      .set('Access-Control-Request-Method', 'POST');

  it('autoriza la web en el computador y en el celular', async () => {
    expect(
      (await preguntar('http://localhost:3000')).headers[
        'access-control-allow-origin'
      ],
    ).toBe('http://localhost:3000');
    expect(
      (await preguntar(CELULAR)).headers['access-control-allow-origin'],
    ).toBe(CELULAR);
  });

  it('sigue sin autorizar a otros equipos ni sitios', async () => {
    for (const ajeno of [
      'http://192.168.1.99:3000',
      'https://sitio-ajeno.example',
    ]) {
      expect(
        (await preguntar(ajeno)).headers['access-control-allow-origin'],
      ).toBeUndefined();
    }
  });

  it('permite la cookie de sesión solo a esos orígenes', async () => {
    const r = await preguntar(CELULAR);
    expect(r.headers['access-control-allow-credentials']).toBe('true');
    expect(r.headers['access-control-allow-origin']).not.toBe('*');
  });
});
