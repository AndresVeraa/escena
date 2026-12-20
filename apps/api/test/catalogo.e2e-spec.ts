import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { artistaPublicoSchema } from '@escena/tipos';
import { AppModule } from '../src/app.module.js';
import { ENTORNO, leerEntorno } from '../src/config/entorno.js';
import { configurarApp } from '../src/configurar-app.js';

describe('GET /artistas/:slug (e2e)', () => {
  let app: NestExpressApplication;
  const pedir = (ruta: string) => request(app.getHttpServer()).get(ruta);

  beforeAll(async () => {
    const entorno = leerEntorno({
      NODE_ENV: 'test',
      WEB_ORIGIN: 'http://localhost:3000',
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

  it('es pública y devuelve el perfil con el formato del esquema compartido', async () => {
    const r = await pedir('/artistas/artista-de-ejemplo').expect(200);
    expect(() => artistaPublicoSchema.parse(r.body)).not.toThrow();
    expect(r.body.esEjemplo).toBe(true);
    // Las tres canciones de ejemplo forman el EP "Entre ríos", en orden.
    expect(r.body.lanzamientos).toHaveLength(1);
    expect(r.body.lanzamientos[0]).toMatchObject({
      titulo: 'Entre ríos',
      tipo: 'ep',
    });
    expect(
      r.body.lanzamientos[0].canciones.map((c: { id: string }) => c.id),
    ).toEqual(['atardecer-en-el-zulia', 'calle-diez', 'brisa-del-pamplonita']);
    // El artista eligió el tocadiscos; cada canción trae la envolvente para los medidores del casete.
    expect(r.body.tema).toBe('tocadiscos');
    expect(r.body.lanzamientos[0].canciones[1].envolventeUrl).toBe(
      '/demo/envolventes/calle-diez.json',
    );
  });

  it('no distingue mayúsculas', async () => {
    await pedir('/artistas/Artista-De-Ejemplo').expect(200);
  });

  it('responde 404 si el artista no existe', async () => {
    const r = await pedir('/artistas/no-existe-nadie').expect(404);
    expect(r.body.message).toBe('No encontramos este artista.');
  });

  it('responde lo mismo (404) con un nombre reservado o con formato inválido', async () => {
    for (const ruta of [
      '/artistas/admin',
      '/artistas/3scena',
      '/artistas/a',
      '/artistas/%3Cscript%3E',
    ]) {
      const r = await pedir(ruta).expect(404);
      expect(JSON.stringify(r.body)).not.toContain('script');
    }
  });

  it('solo trae enlaces https', async () => {
    const r = await pedir('/artistas/artista-de-ejemplo').expect(200);
    for (const enlace of r.body.enlaces)
      expect(enlace.url).toMatch(/^https:\/\//);
  });

  it('no acepta escribir: POST a la misma ruta queda cerrado o no existe', async () => {
    const r = await request(app.getHttpServer())
      .post('/artistas/artista-de-ejemplo')
      .send({ nombre: 'x' });
    expect([401, 404]).toContain(r.status);
  });
});
