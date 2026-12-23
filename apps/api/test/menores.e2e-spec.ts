import { eq } from 'drizzle-orm';
import {
  TEXTOS_CONSENTIMIENTO_ACUDIENTE,
  VERSION_CONSENTIMIENTO_ACUDIENTE,
} from '@escena/tipos';
import { LimpiezaService } from '../src/cuentas/limpieza.service.js';
import {
  acudientes,
  consentimientos,
  pruebasConservadas,
} from '../src/cuentas/tablas.js';
import { CONTRASENA, crearApp, type Prueba } from './ayudas.js';

const DIA = 24 * 60 * 60 * 1000;

describe('Cuentas de 14 a 17 años (e2e)', () => {
  let p: Prueba;
  beforeAll(async () => {
    p = await crearApp();
  });
  afterAll(() => p.cerrar());

  const mama = (nombre: string) => `mama-${nombre}@correo.com`;
  const consultar = (token: string) =>
    p.pedir('post', '/acudiente/consultar', { cuerpo: { token } });
  const autorizar = (token: string, cambios: object = {}) =>
    p.pedir('post', '/acudiente/responder', {
      cuerpo: {
        decision: 'autorizar',
        token,
        certifica: true,
        versionConsentimiento: VERSION_CONSENTIMIENTO_ACUDIENTE,
        ...cambios,
      },
    });
  const negar = (token: string) =>
    p.pedir('post', '/acudiente/responder', {
      cuerpo: { decision: 'negar', token },
    });
  const revocar = (token: string) =>
    p.pedir('post', '/acudiente/revocar', { cuerpo: { token } });
  const editar = (cookie: string, cuerpo: object) =>
    p.pedir('patch', '/cuentas/yo', { cookie, cuerpo });

  it('exige los datos del acudiente, y no los acepta de un adulto', async () => {
    const r = await p
      .registrar('sola', 16, { acudiente: undefined })
      .expect(400);
    expect(r.body.message).toContain('acudiente');
    const acudiente = {
      nombre: 'María',
      correo: 'm@correo.com',
      parentesco: 'madre',
    };
    await p.registrar('sola', 30, { acudiente }).expect(400);
    expect(await p.usuario('sola')).toBeUndefined();
  });

  it('nace pendiente y privada; puede ver su estado, pero nada más (403)', async () => {
    const cookie = await p.conSesion('mateo', 15);
    expect(await p.usuario('mateo')).toMatchObject({
      estado: 'pendiente',
      perfilPrivado: true,
    });
    const yo = await p.pedir('get', '/cuentas/yo', { cookie }).expect(200);
    expect(yo.body).toMatchObject({
      estado: 'pendiente',
      esMenor: true,
      acudiente: { correo: mama('mateo'), estado: 'pendiente' },
    });
    const dias = (Date.parse(yo.body.acudiente.venceEn) - Date.now()) / DIA;
    expect(dias).toBeGreaterThan(6.9);
    expect(dias).toBeLessThanOrEqual(7);
    const r = await editar(cookie, { nombreUsuario: 'mateo2' }).expect(403);
    expect(r.body.codigo).toBe('cuenta-pendiente');
  });

  it('el correo al acudiente no lleva la edad ni el correo del menor, y el código va con hash', async () => {
    const [correo] = await p.correos(mama('mateo'));
    const texto = correo!.parrafos.join(' ');
    expect(texto).toContain('«mateo»');
    expect(texto).not.toContain('mateo@correo.com');
    expect(texto).not.toMatch(/15 años/);
    const token = await p.codigo(mama('mateo'));
    expect(token.length).toBeGreaterThanOrEqual(43); // 256 bits
    const guardado = JSON.stringify(await p.db.select().from(acudientes));
    expect(guardado).not.toContain(token);
  });

  it('el acudiente ve de quién es la cuenta y la autoriza una sola vez, con prueba', async () => {
    const token = await p.codigo(mama('mateo'));
    const r = await consultar(token).expect(200);
    expect(r.body).toEqual({
      accion: 'responder',
      nombreAcudiente: 'María Gómez',
      parentesco: 'madre',
      menor: { nombreUsuario: 'mateo', correo: 'mateo@correo.com', edad: 15 },
    });
    // Sin certificar no se autoriza, y este enlace no sirve para revocar.
    await autorizar(token, { certifica: false }).expect(400);
    await revocar(token).expect(400);
    expect((await p.usuario('mateo'))?.estado).toBe('pendiente');

    await autorizar(token).expect(204);
    const mateo = await p.usuario('mateo');
    expect(mateo).toMatchObject({ estado: 'activa', borrarEn: null });
    const pruebas = await p.db
      .select()
      .from(consentimientos)
      .where(eq(consentimientos.usuarioId, mateo!.id));
    const prueba = pruebas.find((c) => c.tipo === 'acudiente-autoriza');
    expect(prueba).toMatchObject({
      version: VERSION_CONSENTIMIENTO_ACUDIENTE,
      textos: TEXTOS_CONSENTIMIENTO_ACUDIENTE[VERSION_CONSENTIMIENTO_ACUDIENTE],
      acudiente: { nombre: 'María Gómez', correo: mama('mateo') },
    });
    expect(prueba?.ip).toMatch(/^203\.0\./);

    for (const repetir of [consultar, autorizar, negar]) {
      const usado = await repetir(token);
      expect(usado.status).toBe(400);
      expect(usado.body.codigo).toBe('enlace-invalido');
    }
  });

  it('dos respuestas al mismo tiempo: solo cuenta una', async () => {
    await p.registrar('doble', 16).expect(202);
    const token = await p.codigo(mama('doble'));
    const r = await Promise.all([autorizar(token), negar(token)]);
    expect(r.map((x) => x.status).sort((a, b) => a - b)).toEqual([204, 400]);
  });

  it('ya activa, sigue sin poder ver contenido explícito', async () => {
    const cookie = await p.ingresar('mateo');
    await editar(cookie, { mostrarExplicito: true }).expect(403);
    await editar(cookie, { mostrarExplicito: false }).expect(200);
  });

  it('revocar bloquea la cuenta, cierra sus sesiones y permite arrepentirse', async () => {
    const vieja = await p.ingresar('mateo');
    const token = await p.codigo(mama('mateo'), 'Autorizaste');
    expect((await consultar(token).expect(200)).body.accion).toBe('revocar');
    await revocar(token).expect(204);
    await p.pedir('get', '/cuentas/yo', { cookie: vieja }).expect(401);
    const u = await p.usuario('mateo');
    expect(u?.estado).toBe('bloqueada');
    expect(Math.round((u!.borrarEn!.getTime() - Date.now()) / DIA)).toBe(30);

    // Entra solo a ver qué pasó; no puede pedirle permiso a otra persona.
    const cookie = await p.ingresar('mateo');
    const r = await editar(cookie, { nombreUsuario: 'mateo2' }).expect(403);
    expect(r.body.codigo).toBe('cuenta-bloqueada');
    const cuerpo = {
      nombre: 'Amigo Mayor',
      correo: 'amigo@correo.com',
      parentesco: 'otro',
    };
    await p
      .pedir('post', '/cuentas/yo/acudiente', { cookie, cuerpo })
      .expect(409);
    await p
      .pedir('post', '/cuentas/yo/acudiente/reenviar', { cookie })
      .expect(409);

    await autorizar(await p.codigo(mama('mateo'), 'Revocaste')).expect(204);
    expect((await p.usuario('mateo'))?.estado).toBe('activa');
  });

  it('al reenviar o cambiar de acudiente, el enlace anterior deja de servir', async () => {
    const cookie = await p.conSesion('lina', 14);
    const primero = await p.codigo(mama('lina'));
    await p
      .pedir('post', '/cuentas/yo/acudiente/reenviar', { cookie })
      .expect(204);
    const segundo = await p.codigo(mama('lina'));
    expect(segundo).not.toBe(primero);
    await consultar(primero).expect(400);

    const cambiar = (correo: string) =>
      p.pedir('post', '/cuentas/yo/acudiente', {
        cookie,
        cuerpo: { nombre: 'Jorge Pérez', correo, parentesco: 'padre' },
      });
    await cambiar('lina@correo.com').expect(400); // El suyo propio, no.
    await cambiar('papa-lina@correo.com').expect(204);
    await consultar(segundo).expect(400);
    await consultar(await p.codigo('papa-lina@correo.com')).expect(200);
  });

  it('el enlace vence a los 7 días y la cuenta se borra 30 días después', async () => {
    await p.registrar('nico', 17).expect(202);
    const token = await p.codigo(mama('nico'));
    const u = await p.usuario('nico');
    await p.db
      .update(acudientes)
      .set({ tokenVenceEn: new Date(Date.now() - 1000) })
      .where(eq(acudientes.usuarioId, u!.id));
    await consultar(token).expect(400);
    await autorizar(token).expect(400);

    const limpieza = p.app.get(LimpiezaService);
    await limpieza.limpiar(new Date(Date.now() + 36 * DIA));
    expect(await p.usuario('nico')).toBeDefined();
    await limpieza.limpiar(new Date(Date.now() + 38 * DIA));
    expect(await p.usuario('nico')).toBeUndefined();
    // Las autorizadas no se tocan.
    expect(await p.usuario('mateo')).toBeDefined();
    const pruebas = await p.db.select().from(pruebasConservadas);
    expect(pruebas.length).toBeGreaterThan(0);
    expect(JSON.stringify(pruebas)).not.toContain('correo.com');
  });

  it('negar bloquea; el menor puede descargar y borrar sus datos', async () => {
    const vieja = await p.conSesion('sofi', 15);
    await negar(await p.codigo(mama('sofi'))).expect(204);
    await p.pedir('get', '/cuentas/yo', { cookie: vieja }).expect(401);
    const cookie = await p.ingresar('sofi');
    const datos = await p
      .pedir('get', '/cuentas/yo/datos', { cookie })
      .expect(200);
    const respuesta = datos.body.autorizaciones.find(
      (a: { tipo: string }) => a.tipo === 'acudiente-niega',
    );
    expect(respuesta).toBeDefined();
    expect(respuesta.ip).toBeUndefined(); // La IP del acudiente no es suya.
    await p
      .pedir('delete', '/cuentas/yo', {
        cookie,
        cuerpo: { contrasena: CONTRASENA },
      })
      .expect(204);
    expect(await p.usuario('sofi')).toBeUndefined();
  });

  it('un código inventado no sirve, y los intentos se limitan por IP', async () => {
    const probar = () =>
      p.pedir('post', '/acudiente/consultar', {
        cuerpo: { token: 'x'.repeat(43) },
        ip: '198.51.100.77',
      });
    for (let i = 0; i < 30; i++) await probar().expect(400);
    await probar().expect(429);
  });
});
