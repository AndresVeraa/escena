import { Controller, Get, INestApplication, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { GuardiaRutasPublicas } from '../src/comun/guardia-rutas-publicas.js';
import { SaludModule } from '../src/salud/salud.module.js';

// Ruta de prueba SIN @Publica(): debe quedar cerrada.
@Controller('privada')
class ControladorPrivado {
  @Get()
  leer() {
    return { secreto: 'no deberías ver esto' };
  }
}

@Module({
  imports: [SaludModule],
  controllers: [ControladorPrivado],
  providers: [{ provide: APP_GUARD, useClass: GuardiaRutasPublicas }],
})
class ModuloDePrueba {}

describe('Rutas cerradas por defecto (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [ModuloDePrueba],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /salud es pública y responde ok', () => {
    return request(app.getHttpServer())
      .get('/salud')
      .expect(200)
      .expect({ estado: 'ok' });
  });

  it('una ruta sin @Publica() responde 401 y no devuelve datos', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/privada')
      .expect(401);
    expect(JSON.stringify(respuesta.body)).not.toContain('secreto');
  });
});
