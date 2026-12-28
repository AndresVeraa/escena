import { eq } from 'drizzle-orm';
import { sesiones } from '../src/cuentas/tablas.js';
import {
  codigoDeApp,
  CONTRASENA,
  cookieDe,
  crearApp,
  Prueba,
} from './ayudas.js';

const correo = (n: string) => `${n}@correo.com`;

describe('Verificación en dos pasos', () => {
  let p: Prueba;
  let mia: Awaited<ReturnType<Prueba['equipo']>>;
  beforeAll(async () => {
    p = await crearApp();
    mia = await p.equipo('marta');
  });
  afterAll(() => p.cerrar());

  const entrar = (n: string, cambios: object = {}) =>
    p.pedir('post', '/cuentas/ingresar', {
      cuerpo: { correo: correo(n), contrasena: CONTRASENA, ...cambios },
    });
  const panel = (cookie?: string) =>
    p.pedir('get', '/moderacion/panel', { cookie });

  it('con la contraseña sola no se entra, y no se entrega ninguna cookie', async () => {
    const r = await entrar('marta').expect(403);
    expect(r.body.codigo).toBe('falta-codigo');
    expect(cookieDe(r)).toBe('');
    // Con la contraseña mala no se dice que hay un segundo paso.
    const mala = await entrar('marta', { contrasena: 'no es esta 99' }).expect(
      401,
    );
    expect(JSON.stringify(mala.body)).not.toContain('codigo');
  });

  it('entra con el código de la app, una sola vez por código', async () => {
    const codigo = codigoDeApp(mia.uri);
    const r = await entrar('marta', { codigo }).expect(204);
    await panel(cookieDe(r)).expect(200);
    const otra = await entrar('marta', { codigo }).expect(403);
    expect(otra.body.codigo).toBe('codigo-incorrecto');
  });

  it('un código de respaldo sirve una vez', async () => {
    const codigo = mia.codigos[0]!;
    await entrar('marta', { codigo }).expect(204);
    await entrar('marta', { codigo }).expect(403);
  });

  it('frena a quien adivina códigos', async () => {
    await p.equipo('frenada');
    for (let i = 0; i < 5; i++)
      await entrar('frenada', { codigo: `00000${i}` }).expect(403);
    await entrar('frenada', { codigo: '000009' }).expect(429);
  });

  it('una sesión ajena en el navegador no reemplaza el segundo paso', async () => {
    const ajena = await p.conSesion('ajena');
    await p
      .pedir('post', '/cuentas/ingresar', {
        cookie: ajena,
        cuerpo: {
          correo: correo('marta'),
          contrasena: CONTRASENA,
          codigo: '123456',
        },
      })
      .expect(403);
  });

  it('sin activarlo, el rol no sirve para nada', async () => {
    await p.conSesion('sinpasos');
    await p
      .pedir('post', '/moderacion/equipo', { cookie: mia.cookie })
      .expect(403);
    const admin = await p.equipo('jefa', 'administrador');
    await p
      .pedir('post', '/moderacion/equipo', {
        cookie: admin.cookie,
        cuerpo: { nombreUsuario: 'sinpasos', contrasena: CONTRASENA },
      })
      .expect(204);
    const cookie = await p.ingresar('sinpasos');
    const r = await panel(cookie).expect(403);
    expect(r.body.codigo).toBe('faltan-dos-pasos');
  });

  it('solo el equipo lo activa, y siempre con la contraseña', async () => {
    const ana = await p.conSesion('ana');
    const iniciar = (cookie: string, contrasena = CONTRASENA) =>
      p.pedir('post', '/cuentas/yo/dos-pasos', {
        cookie,
        cuerpo: { contrasena },
      });
    await iniciar(ana).expect(403);
    await iniciar(mia.cookie).expect(409);
    const codigos = (contrasena: string) =>
      p.pedir('post', '/cuentas/yo/dos-pasos/codigos', {
        cookie: mia.cookie,
        cuerpo: { contrasena },
      });
    const mala = await codigos('no es esta 99');
    expect([400, 401, 403]).toContain(mala.status);
    const { body } = await codigos(CONTRASENA).expect(201);
    expect(body.codigos).toHaveLength(10);
    // Los de antes ya no sirven.
    await entrar('marta', { codigo: mia.codigos[1] }).expect(403);
  });

  it('a las 12 horas hay que volver a entrar para moderar, no para escuchar', async () => {
    const vieja = await p.equipo('dormida');
    await p.db
      .update(sesiones)
      .set({ createdAt: new Date(Date.now() - 13 * 60 * 60_000) })
      .where(eq(sesiones.userId, vieja.id));
    const r = await panel(vieja.cookie).expect(403);
    expect(r.body.codigo).toBe('sesion-vieja');
    await p.leer('/cuentas/yo', vieja.cookie);
  });

  it('la clave y los códigos no salen en "Descargar mis datos"', async () => {
    const datos = JSON.stringify(await p.leer('/cuentas/yo/datos', mia.cookie));
    expect(datos).not.toContain(new URL(mia.uri).searchParams.get('secret'));
    expect(datos).not.toContain(mia.codigos[2]);
  });
});
