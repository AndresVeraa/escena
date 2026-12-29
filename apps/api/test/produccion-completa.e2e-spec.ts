import type { Almacen } from '../src/archivos/almacen.js';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { VERSION_CONSENTIMIENTO_ACUDIENTE } from '@escena/tipos';
import { migrarBase } from '../src/base-datos/base-datos.js';
import type { ColaCorreos } from '../src/correos/cola.js';
import { CORREOS } from '../src/correos/correos.js';
import { correosPendientes } from '../src/correos/tablas.js';
import { sembrar } from '../src/semilla/semilla.js';
import { cookieDe, crearApp, datosRegistro, type Prueba } from './ayudas.js';

const PUERTO = 54_331;
const URL_BASE = `postgres://postgres:x@127.0.0.1:${PUERTO}/postgres?sslmode=disable`;
const WEB = 'https://escena.example';

type Enviado = { to: string[]; subject: string; text: string };

/**
 * La API completa como en producción: Postgres por la red, archivos en R2 y correos con
 * Resend. Solo se simula lo que está en internet.
 */
describe('La API completa en modo producción', () => {
  let base: PGlite;
  let servidor: PGLiteSocketServer;
  let p: Prueba;
  let resendCaido = false;
  const enviados: Enviado[] = [];
  const claves: string[] = [];

  beforeAll(async () => {
    vi.stubGlobal('fetch', (async (url: string | URL, o?: RequestInit) => {
      if (String(url) !== 'https://api.resend.com/emails')
        throw new Error('La prueba no puede salir a internet.');
      if (resendCaido) return new Response('{}', { status: 503 });
      claves.push((o!.headers as Record<string, string>)['Idempotency-Key']!);
      enviados.push(JSON.parse(o!.body as string) as Enviado);
      return new Response('{}', { status: 200 });
    }) as typeof fetch);
    base = await PGlite.create({ extensions: { pg_trgm, unaccent } });
    servidor = new PGLiteSocketServer({
      db: base,
      port: PUERTO,
      maxConnections: 20,
    });
    await servidor.start();
    await migrarBase(URL_BASE);
    p = await crearApp({
      NODE_ENV: 'production',
      WEB_ORIGIN: WEB,
      SECRETO_SESIONES: 'x'.repeat(40),
      SECRETO_WORKER: 'w'.repeat(40),
      URL_BASE_DATOS: URL_BASE,
      REGISTRO_ABIERTO: 'si',
      REGISTRO_MENORES: 'si',
      R2_CUENTA: 'a'.repeat(32),
      R2_CLAVE_ID: 'b'.repeat(32),
      R2_CLAVE_SECRETA: 'c'.repeat(64),
      R2_BUCKET: 'escena-archivos',
      RESEND_CLAVE: 're_prueba',
      CORREO_REMITENTE: 'Escena <hola@escena.example>',
    });
  });
  afterAll(async () => {
    await p?.cerrar();
    await servidor?.stop();
    await base?.close();
    vi.unstubAllGlobals();
  });

  const pedir = (ruta: string, cuerpo: object) =>
    p.pedir('post', ruta, { cuerpo, origen: WEB });
  const correoPara = (para: string, asunto: string) =>
    vi.waitFor(
      () => {
        const c = enviados.findLast(
          (e) => e.to[0] === para && e.subject.includes(asunto),
        );
        if (!c) throw new Error(`Aún no llega "${asunto}"`);
        return c;
      },
      { timeout: 8000 },
    );
  const enlace = async (para: string, asunto: string) =>
    (await correoPara(para, asunto)).text.match(/#(\S+)/)![1]!;
  const pendientes = () => p.db.select().from(correosPendientes);

  it('responde sana, entrega archivos firmados de R2 y esconde lo de desarrollo', async () => {
    await p.pedir('get', '/salud').expect(200);
    await sembrar(p.db, {
      guardar: async () => {},
      firmar: async (c: string) => c,
    } as unknown as Almacen);
    const artista = await p.leer('/artistas/camilo-rios');
    const { audioUrl } = artista.lanzamientos[0].canciones[0];
    expect(audioUrl).toMatch(
      /^https:\/\/a{32}\.r2\.cloudflarestorage\.com\/escena-archivos\/.+X-Amz-Signature=/,
    );
    await p.pedir('get', '/dev/correos').expect(404);
    await p
      .pedir('get', `/archivos/${Date.now() + 9e6}/x/audio/a.m4a`)
      .expect(404);
  });

  it('una cuenta se crea, confirma y entra con cookie segura', async () => {
    await pedir('/cuentas/registro', datosRegistro('adulta')).expect(202);
    const token = await enlace('adulta@correo.com', 'Confirma');
    await pedir('/cuentas/verificar-correo', { token }).expect(204);
    const datos = datosRegistro('adulta');
    const r = await pedir('/cuentas/ingresar', {
      correo: datos.correo,
      contrasena: datos.contrasena,
    }).expect(204);
    expect(String(r.headers['set-cookie'])).toMatch(/__Secure-.*Secure/);
    await p.leer('/cuentas/yo', cookieDe(r));
    expect(await pendientes()).toHaveLength(0);
  });

  it('si el correo se cae cuando el acudiente autoriza, no se pierde su enlace para revocar', async () => {
    await pedir('/cuentas/registro', datosRegistro('juana', 15)).expect(202);
    const token = await enlace('mama-juana@correo.com', '');
    resendCaido = true;
    await pedir('/acudiente/responder', {
      token,
      decision: 'autorizar',
      certifica: true,
      versionConsentimiento: VERSION_CONSENTIMIENTO_ACUDIENTE,
    }).expect(204);
    expect((await p.usuario('juana'))?.estado).toBe('activa');
    // Los dos avisos quedan guardados y nadie puede leerlos en la base.
    await vi.waitFor(
      async () =>
        expect((await pendientes()).map((f) => f.intentos)).toEqual([1, 1]),
      { timeout: 8000 },
    );
    expect(JSON.stringify(await pendientes())).not.toMatch(/juana|http/);

    // Con el correo caído tampoco se nota si un correo tiene cuenta.
    for (const correo of ['adulta@correo.com', 'nadie@correo.com'])
      await pedir('/cuentas/recuperar', { correo }).expect(202);

    await vi.waitFor(
      async () =>
        expect((await pendientes()).map((f) => f.intentos)).toEqual([1, 1, 1]),
      { timeout: 8000 },
    );
    resendCaido = false;
    const cola = p.app.get<ColaCorreos>(CORREOS);
    await cola.procesar(new Date(Date.now() + 6 * 60_000));
    expect(await pendientes()).toHaveLength(0);
    const revocar = await enlace('mama-juana@correo.com', '');
    await pedir('/acudiente/revocar', { token: revocar }).expect(204);
    expect((await p.usuario('juana'))?.estado).toBe('bloqueada');
    expect(new Set(claves).size).toBe(claves.length);
  });
});
