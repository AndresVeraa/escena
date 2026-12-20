import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  VERSION_CONSENTIMIENTO_LISTA_ESPERA,
  TEXTOS_CONSENTIMIENTO_LISTA_ESPERA,
} from '@escena/tipos';
import { AppModule } from '../src/app.module.js';
import { ENTORNO, leerEntorno } from '../src/config/entorno.js';
import { configurarApp } from '../src/configurar-app.js';
import { LIMITADOR_LISTA_ESPERA } from '../src/comun/limitador/limitador.js';
import { LimitadorEnMemoria } from '../src/comun/limitador/limitador-en-memoria.js';
import { REPOSITORIO_LISTA_ESPERA } from '../src/lista-espera/repositorio.js';
import { RepositorioListaEsperaEnMemoria } from '../src/lista-espera/repositorio-en-memoria.js';

const ORIGEN_WEB = 'http://localhost:3000';
const MAXIMO_POR_IP = 3;

const valida = {
  correo: 'ana@correo.com',
  mayorDeEdad: true,
  acepta: true,
  versionConsentimiento: VERSION_CONSENTIMIENTO_LISTA_ESPERA,
  sitioWeb: '',
};

describe('POST /lista-espera (e2e)', () => {
  let app: NestExpressApplication;
  let repositorio: RepositorioListaEsperaEnMemoria;
  let ipFalsa = 0;
  // Cada prueba usa su propia IP para no chocar con el límite (TRUST_PROXY=1 en estas pruebas).
  const nuevaIp = () => `203.0.113.${++ipFalsa}`;
  const enviar = (cuerpo: unknown, ip = nuevaIp()) =>
    request(app.getHttpServer())
      .post('/lista-espera')
      .set('X-Forwarded-For', ip)
      .send(cuerpo as object);

  beforeEach(async () => {
    const entorno = leerEntorno({
      NODE_ENV: 'test',
      WEB_ORIGIN: ORIGEN_WEB,
      TRUST_PROXY: '1',
    });
    repositorio = new RepositorioListaEsperaEnMemoria();
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ENTORNO)
      .useValue(entorno)
      .overrideProvider(LIMITADOR_LISTA_ESPERA)
      .useValue(new LimitadorEnMemoria(MAXIMO_POR_IP, 60_000))
      .overrideProvider(REPOSITORIO_LISTA_ESPERA)
      .useValue(repositorio)
      .compile();
    app = modulo.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    configurarApp(app, entorno);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('inscribe un correo válido y guarda la prueba del consentimiento con la IP', async () => {
    await enviar({ ...valida, correo: '  Ana@Correo.com ' }, '198.51.100.7')
      .expect(202)
      .expect({ ok: true });
    const [inscripcion] = repositorio.todas();
    expect(inscripcion).toMatchObject({
      correo: 'ana@correo.com',
      ip: '198.51.100.7',
      versionConsentimiento: VERSION_CONSENTIMIENTO_LISTA_ESPERA,
      confirmaMayorDeEdad: true,
      textosAceptados: {
        edad: 'Tengo 18 años o más.',
        autorizacion:
          TEXTOS_CONSENTIMIENTO_LISTA_ESPERA[
            VERSION_CONSENTIMIENTO_LISTA_ESPERA
          ].autorizacion,
      },
      estado: 'sin_confirmar',
    });
    expect(inscripcion?.fecha).toBeInstanceOf(Date);
  });

  it('responde exactamente igual si el correo ya estaba inscrito, y no lo duplica', async () => {
    const primera = await enviar(valida).expect(202);
    const segunda = await enviar(valida).expect(202);
    expect(segunda.body).toEqual(primera.body);
    expect(repositorio.todas()).toHaveLength(1);
  });

  it('con el campo trampa lleno responde igual pero no guarda nada', async () => {
    await enviar({ ...valida, sitioWeb: 'https://spam.example' })
      .expect(202)
      .expect({ ok: true });
    expect(repositorio.todas()).toHaveLength(0);
  });

  it('rechaza la casilla sin marcar', async () => {
    await enviar({ ...valida, acepta: false }).expect(400);
    expect(repositorio.todas()).toHaveLength(0);
  });

  it('rechaza la casilla de edad sin marcar o ausente', async () => {
    await enviar({ ...valida, mayorDeEdad: false }).expect(400);
    const { mayorDeEdad: _omitida, ...sinEdad } = valida;
    await enviar(sinEdad).expect(400);
    expect(repositorio.todas()).toHaveLength(0);
  });

  it('rechaza un correo inválido sin repetir lo que se mandó', async () => {
    const r = await enviar({
      ...valida,
      correo: '<script>alert(1)</script>',
    }).expect(400);
    expect(JSON.stringify(r.body)).not.toContain('script');
  });

  it('rechaza campos de más (por ejemplo, intentar mandar el texto aceptado o un rol)', async () => {
    await enviar({ ...valida, textosAceptados: { edad: 'otro' } }).expect(400);
    await enviar({ ...valida, rol: 'admin' }).expect(400);
  });

  it('rechaza una versión de consentimiento que no existe', async () => {
    await enviar({ ...valida, versionConsentimiento: '1999-01-01' }).expect(
      400,
    );
  });

  it('rechaza cuerpos de más de 10 KB', async () => {
    await enviar({ ...valida, sitioWeb: 'x'.repeat(11_000) }).expect(413);
  });

  it('limita los envíos por IP y responde 429 al superar el máximo', async () => {
    const ip = '192.0.2.50';
    for (let i = 0; i < MAXIMO_POR_IP; i++) {
      await enviar({ ...valida, correo: `persona${i}@correo.com` }, ip).expect(
        202,
      );
    }
    await enviar({ ...valida, correo: 'otra@correo.com' }, ip).expect(429);
    // Otra IP sigue pudiendo inscribirse.
    await enviar({ ...valida, correo: 'otra@correo.com' }).expect(202);
  });

  it('el campo trampa también cuenta para el límite', async () => {
    const ip = '192.0.2.60';
    for (let i = 0; i < MAXIMO_POR_IP; i++) {
      await enviar({ ...valida, sitioWeb: 'bot' }, ip).expect(202);
    }
    await enviar(valida, ip).expect(429);
  });

  it('solo responde CORS a la web de Escena', async () => {
    const propia = await request(app.getHttpServer())
      .options('/lista-espera')
      .set('Origin', ORIGEN_WEB)
      .set('Access-Control-Request-Method', 'POST');
    expect(propia.headers['access-control-allow-origin']).toBe(ORIGEN_WEB);

    const ajena = await request(app.getHttpServer())
      .options('/lista-espera')
      .set('Origin', 'https://sitio-ajeno.example')
      .set('Access-Control-Request-Method', 'POST');
    // La API responde siempre con su único origen permitido; el navegador bloquea al sitio ajeno
    // porque no coincide. Lo importante: nunca se autoriza el origen ajeno ni "*".
    expect(ajena.headers['access-control-allow-origin']).not.toBe(
      'https://sitio-ajeno.example',
    );
    expect(ajena.headers['access-control-allow-origin']).not.toBe('*');
  });
});

describe('ListaEsperaModule en producción', () => {
  it('se niega a arrancar con el límite y el almacenamiento en memoria', async () => {
    const entorno = leerEntorno({
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://escena.example',
    });
    const crear = Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ENTORNO)
      .useValue(entorno)
      .compile();
    await expect(crear).rejects.toThrow(/en memoria/);
  });
});
