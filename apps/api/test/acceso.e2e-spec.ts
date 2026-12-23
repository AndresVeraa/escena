import { Controller, Get, Module, Post } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { Roles } from '../src/comun/acceso/sesion.js';
import { usuarios } from '../src/cuentas/tablas.js';
import { crearApp, type Prueba } from './ayudas.js';

// Rutas de prueba SIN @Publica(): deben quedar cerradas.
@Controller('privada')
class ControladorPrivado {
  @Get()
  leer() {
    return { secreto: 'solo con sesión' };
  }
  @Post()
  cambiar() {
    return { secreto: 'cambiado' };
  }
  @Roles('moderador', 'administrador')
  @Get('moderacion')
  moderar() {
    return { secreto: 'solo moderación' };
  }
}
@Module({ controllers: [ControladorPrivado] })
class ModuloPrivado {}

describe('Acceso: nada se permite por defecto', () => {
  let p: Prueba;
  let cookie: string;
  beforeAll(async () => {
    p = await crearApp({}, [ModuloPrivado]);
    cookie = await p.conSesion('acceso-uno');
  });
  afterAll(() => p.cerrar());

  const nadaSecreto = (r: { body: unknown }) =>
    expect(JSON.stringify(r.body)).not.toContain('secreto');

  it('GET /salud es pública', async () => {
    await p.pedir('get', '/salud').expect(200).expect({ estado: 'ok' });
  });

  it('sin sesión, 401 y sin datos; con sesión, pasa', async () => {
    nadaSecreto(await p.pedir('get', '/privada').expect(401));
    await p.pedir('get', '/privada', { cookie }).expect(200);
  });

  it('todas las rutas de "mi cuenta" responden 401 sin sesión', async () => {
    const rutas = [
      ['get', '/cuentas/yo'],
      ['patch', '/cuentas/yo'],
      ['delete', '/cuentas/yo'],
      ['get', '/cuentas/yo/datos'],
      ['post', '/cuentas/yo/contrasena'],
      ['post', '/cuentas/yo/correo'],
      ['post', '/cuentas/yo/acudiente'],
      ['post', '/cuentas/yo/acudiente/reenviar'],
      ['post', '/cuentas/salir'],
    ] as const;
    for (const [metodo, ruta] of rutas)
      await p.pedir(metodo, ruta, { cuerpo: {} }).expect(401);
  });

  it('una cookie inventada o alterada no sirve', async () => {
    const [nombre, valor] = cookie.split('=') as [string, string];
    for (const falsa of [
      `${nombre}=inventada`,
      `${nombre}=${valor.slice(0, -10)}AAAAAAA%3D`,
    ])
      await p.pedir('get', '/privada', { cookie: falsa }).expect(401);
  });

  it('CSRF: otra página no puede cambiar nada aunque el navegador mande la cookie', async () => {
    for (const origen of ['https://sitio-ajeno.example', 'null', null])
      nadaSecreto(
        await p.pedir('post', '/privada', { cookie, origen }).expect(403),
      );
    await p.pedir('post', '/privada', { cookie }).expect(201);
  });

  it('moderar: 403 para un fan, y para una moderadora sin verificación en dos pasos', async () => {
    const poner = (cambio: Partial<typeof usuarios.$inferInsert>) =>
      p.db.update(usuarios).set(cambio).where(eq(usuarios.name, 'acceso-uno'));
    const ruta = '/privada/moderacion';
    nadaSecreto(await p.pedir('get', ruta, { cookie }).expect(403));
    await poner({ rol: 'moderador' });
    nadaSecreto(await p.pedir('get', ruta, { cookie }).expect(403));
    await poner({ dosPasos: true });
    await p.pedir('get', ruta, { cookie }).expect(200);
    await poner({ rol: 'fan' });
    // El cambio de rol vale en la siguiente petición, sin esperar a que venza la sesión.
    await p.pedir('get', ruta, { cookie }).expect(403);
  });
});
