import { eq } from 'drizzle-orm';
import { miCuentaSchema } from '@escena/tipos';
import {
  accesos,
  consentimientos,
  pruebasConservadas,
  sesiones,
  usuarios,
  verificaciones,
} from '../src/cuentas/tablas.js';
import { sembrar } from '../src/semilla/semilla.js';
import {
  CONTRASENA,
  cookieDe,
  crearApp,
  datosRegistro,
  type Prueba,
} from './ayudas.js';

describe('Cuentas (e2e)', () => {
  let p: Prueba;
  beforeAll(async () => {
    p = await crearApp();
  });
  afterAll(() => p.cerrar());

  describe('registro', () => {
    it('crea la cuenta con la prueba del consentimiento, y sin la contraseña en claro', async () => {
      await p
        .registrar('ana')
        .expect(202)
        .expect({ siguiente: 'confirmar-correo' });
      const u = await p.usuario('ana');
      expect(u).toMatchObject({ rol: 'fan', estado: 'activa' });
      const [acceso] = await p.db
        .select()
        .from(accesos)
        .where(eq(accesos.userId, u!.id));
      expect(acceso?.password).not.toContain(CONTRASENA);
      const [prueba] = await p.db
        .select()
        .from(consentimientos)
        .where(eq(consentimientos.usuarioId, u!.id));
      expect(prueba).toMatchObject({ tipo: 'registro' });
      expect(prueba?.ip).toMatch(/^203\.0\./);
      expect(prueba?.textos.autorizacion).toContain('Ley 1581 de 2012');
    });

    it('con un correo que ya existe responde igual, no crea nada y avisa al dueño', async () => {
      const r = await p
        .registrar('otra-ana', 25, { correo: 'ana@correo.com' })
        .expect(202);
      expect(r.body).toEqual({ siguiente: 'confirmar-correo' });
      expect(await p.usuario('otra-ana')).toBeUndefined();
      expect((await p.correos('ana@correo.com'))[0]?.asunto).toBe(
        'Ya tienes una cuenta en Escena',
      );
    });

    it('con menos de 14 años responde 400 y no guarda nada', async () => {
      const r = await p.registrar('nino', 13).expect(400);
      expect(r.body.message).toContain('14 años');
      expect(await p.usuario('nino')).toBeUndefined();
      expect(await p.correos('nino@correo.com')).toHaveLength(0);
    });

    it('rechaza rol, estado, casilla sin marcar y contraseñas muy comunes', async () => {
      for (const cambios of [
        { rol: 'administrador' },
        { estado: 'activa' },
        { acepta: false },
        { versionConsentimiento: '1999-01-01' },
        { contrasena: '12345678' },
      ])
        await p.registrar('mala', 25, cambios).expect(400);
      expect(await p.usuario('mala')).toBeUndefined();
    });

    it('no deja usar un nombre ocupado, reservado o de un artista', async () => {
      await sembrar(p.db);
      for (const nombreUsuario of ['ana', 'ANA', 'artista-de-ejemplo']) {
        const r = await p
          .registrar('repetida', 25, { nombreUsuario })
          .expect(409);
        expect(r.body.codigo).toBe('nombre-ocupado');
      }
      await p
        .registrar('repetida', 25, { nombreUsuario: 'soporte-escena' })
        .expect(400);
    });

    it('dos registros al mismo tiempo con el mismo nombre: solo uno queda', async () => {
      const r = await Promise.all([
        p.registrar('gemela', 25, { correo: 'g1@correo.com' }),
        p.registrar('gemela', 25, { correo: 'g2@correo.com' }),
      ]);
      expect(r.map((x) => x.status).sort((a, b) => a - b)).toEqual([202, 409]);
    });

    it('limita los registros por IP', async () => {
      const cuerpo = datosRegistro('nino', 10);
      const ip = '198.51.100.9';
      for (let i = 0; i < 10; i++)
        await p.pedir('post', '/cuentas/registro', { cuerpo, ip }).expect(400);
      await p.pedir('post', '/cuentas/registro', { cuerpo, ip }).expect(429);
    });
  });

  describe('entrar y salir', () => {
    it('pide confirmar el correo antes de entrar', async () => {
      await p.registrar('luis').expect(202);
      const cuerpo = { correo: 'luis@correo.com', contrasena: CONTRASENA };
      const r = await p
        .pedir('post', '/cuentas/ingresar', { cuerpo })
        .expect(403);
      expect(r.body.codigo).toBe('correo-sin-confirmar');
      expect(r.headers['set-cookie']).toBeUndefined();
      const token = await p.codigo('luis@correo.com', 'Confirma');
      await p
        .pedir('post', '/cuentas/verificar-correo', { cuerpo: { token } })
        .expect(204);
      const ok = await p
        .pedir('post', '/cuentas/ingresar', { cuerpo })
        .expect(204);
      const [cookie] = ok.headers['set-cookie'] as unknown as string[];
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      const yo = await p
        .pedir('get', '/cuentas/yo', { cookie: cookieDe(ok) })
        .expect(200);
      expect(miCuentaSchema.parse(yo.body)).toMatchObject({
        nombreUsuario: 'luis',
        esMenor: false,
        acudiente: null,
      });
      expect(yo.headers['cache-control']).toBe('no-store');
    });

    it('responde lo mismo con un correo que no existe que con una contraseña mala', async () => {
      const entrar = (correo: string) =>
        p
          .pedir('post', '/cuentas/ingresar', {
            cuerpo: { correo, contrasena: 'otra-cosa-9' },
          })
          .expect(401);
      const mal = await entrar('luis@correo.com');
      const nadie = await entrar('nadie@correo.com');
      expect(nadie.body).toEqual(mal.body);
    });

    it('a los 5 fallos bloquea un rato, incluso con la contraseña correcta', async () => {
      const ip = '198.51.100.20';
      const intentar = (contrasena: string) =>
        p.pedir('post', '/cuentas/ingresar', {
          cuerpo: { correo: 'luis@correo.com', contrasena },
          ip,
        });
      for (let i = 0; i < 5; i++) await intentar('otra-cosa-9').expect(401);
      await intentar(CONTRASENA).expect(429);
      // Desde otra conexión, quien es dueño de la cuenta puede entrar.
      await p.ingresar('luis');
    });

    it('salir invalida la sesión en el servidor', async () => {
      const cookie = await p.ingresar('luis');
      await p.pedir('post', '/cuentas/salir', { cookie }).expect(204);
      await p.pedir('get', '/cuentas/yo', { cookie }).expect(401);
    });
  });

  describe('contraseña y correo', () => {
    it('recuperar: igual exista o no, un solo uso, con hash, y cierra las sesiones', async () => {
      const cookie = await p.conSesion('rosa');
      for (const correo of ['rosa@correo.com', 'nadie@correo.com'])
        await p
          .pedir('post', '/cuentas/recuperar', { cuerpo: { correo } })
          .expect(202)
          .expect({});
      const token = await p.codigo('rosa@correo.com', 'contraseña nueva');
      const guardadas = await p.db.select().from(verificaciones);
      expect(guardadas.length).toBeGreaterThan(0);
      expect(JSON.stringify(guardadas)).not.toContain(token);

      const nueva = 'cerro tasajero 9';
      const cuerpo = { token, contrasena: nueva };
      await p.pedir('post', '/cuentas/restablecer', { cuerpo }).expect(204);
      await p.pedir('post', '/cuentas/restablecer', { cuerpo }).expect(400);
      await p.pedir('get', '/cuentas/yo', { cookie }).expect(401);
      await p.ingresar('rosa', nueva);
    });

    it('cambiar la contraseña exige la actual y cierra las otras sesiones', async () => {
      const otra = await p.conSesion('pedro');
      const cookie = await p.ingresar('pedro');
      const cambiar = (actual: string) =>
        p.pedir('post', '/cuentas/yo/contrasena', {
          cookie,
          cuerpo: { actual, nueva: 'puente viejo 44' },
        });
      await cambiar('no-es-esta').expect(403);
      const r = await cambiar(CONTRASENA).expect(204);
      await p.pedir('get', '/cuentas/yo', { cookie: otra }).expect(401);
      await p.pedir('get', '/cuentas/yo', { cookie }).expect(401);
      // Este equipo sigue dentro, con una sesión nueva.
      await p.pedir('get', '/cuentas/yo', { cookie: cookieDe(r) }).expect(200);
    });

    it('el correo solo cambia al abrir el enlace del correo nuevo', async () => {
      const cookie = await p.conSesion('sara');
      const cambiar = (correo: string, contrasena = CONTRASENA) =>
        p.pedir('post', '/cuentas/yo/correo', {
          cookie,
          cuerpo: { correo, contrasena },
        });
      await cambiar('sara2@correo.com', 'no-es-esta').expect(403);
      await cambiar('sara2@correo.com').expect(202);
      expect((await p.usuario('sara'))?.email).toBe('sara@correo.com');
      expect((await p.correos('sara@correo.com'))[0]?.asunto).toContain(
        'cambiar el correo',
      );
      // Con el correo de otra persona responde igual, pero no le llega ningún enlace.
      const antes = (await p.correos('luis@correo.com')).length;
      await cambiar('luis@correo.com').expect(202);
      expect(await p.correos('luis@correo.com')).toHaveLength(antes);

      const token = await p.codigo('sara2@correo.com');
      await p
        .pedir('post', '/cuentas/verificar-correo', { cuerpo: { token } })
        .expect(204);
      expect(await p.usuario('sara')).toMatchObject({
        email: 'sara2@correo.com',
        emailVerified: true,
      });
    });

    it('un enlace alterado no sirve', async () => {
      await p.registrar('ines').expect(202);
      const token = await p.codigo('ines@correo.com');
      const cuerpo = { token: `${token.slice(0, -6)}AAAAAA` };
      await p
        .pedir('post', '/cuentas/verificar-correo', { cuerpo })
        .expect(400);
      expect((await p.usuario('ines'))?.emailVerified).toBe(false);
    });
  });

  describe('mi cuenta', () => {
    it('solo cambia la propia, y no deja tocar el rol ni el id', async () => {
      const cookie = await p.conSesion('caro');
      const ana = await p.usuario('ana');
      const editar = (cuerpo: object) =>
        p.pedir('patch', '/cuentas/yo', { cookie, cuerpo });
      await editar({ id: ana!.id, nombreUsuario: 'robada' }).expect(400);
      await editar({ rol: 'moderador' }).expect(400);
      await editar({ nombreUsuario: 'ana' }).expect(409);
      const r = await editar({
        nombreUsuario: 'carolina',
        mostrarExplicito: true,
      }).expect(200);
      expect(r.body).toMatchObject({
        nombreUsuario: 'carolina',
        mostrarExplicito: true,
      });
      expect((await p.usuario('ana'))?.id).toBe(ana!.id);
    });

    it('la descarga trae solo los datos propios, sin hash ni códigos', async () => {
      const cookie = await p.conSesion('diego');
      const r = await p
        .pedir('get', '/cuentas/yo/datos', { cookie })
        .expect(200);
      expect(r.headers['content-disposition']).toContain('attachment');
      expect(r.body.cuenta.correo).toBe('diego@correo.com');
      expect(r.body.autorizaciones).toHaveLength(1);
      expect(r.body.sesionesAbiertas).toHaveLength(1);
      expect(r.body.sesionesAbiertas[0].ip).toMatch(/^203\.0\./);
      const texto = JSON.stringify(r.body);
      for (const ajeno of ['ana@correo.com', 'luis@correo.com'])
        expect(texto).not.toContain(ajeno);
      const u = await p.usuario('diego');
      const [s] = await p.db
        .select()
        .from(sesiones)
        .where(eq(sesiones.userId, u!.id));
      const [a] = await p.db
        .select()
        .from(accesos)
        .where(eq(accesos.userId, u!.id));
      expect(texto).not.toContain(s!.token);
      expect(texto).not.toContain(a!.password!);
    });

    it('eliminar exige la contraseña, borra todo y deja una prueba sin datos personales', async () => {
      const cookie = await p.conSesion('olga');
      const u = await p.usuario('olga');
      const eliminar = (contrasena: string) =>
        p.pedir('delete', '/cuentas/yo', { cookie, cuerpo: { contrasena } });
      await eliminar('no-es-esta').expect(403);
      expect(await p.usuario('olga')).toBeDefined();
      await eliminar(CONTRASENA).expect(204);

      expect(await p.usuario('olga')).toBeUndefined();
      const id = u!.id;
      const restos = [
        await p.db.select().from(sesiones).where(eq(sesiones.userId, id)),
        await p.db.select().from(accesos).where(eq(accesos.userId, id)),
        await p.db
          .select()
          .from(consentimientos)
          .where(eq(consentimientos.usuarioId, id)),
      ];
      expect(restos.flat()).toHaveLength(0);
      await p.pedir('get', '/cuentas/yo', { cookie }).expect(401);

      const pruebas = await p.db.select().from(pruebasConservadas);
      expect(pruebas).toHaveLength(1);
      expect(pruebas[0]).toMatchObject({ tipo: 'registro' });
      const texto = JSON.stringify(pruebas);
      for (const dato of ['olga', 'correo.com', '203.0.', id])
        expect(texto).not.toContain(dato);
      // El correo queda libre para volver a empezar.
      await p.registrar('olga').expect(202);
      expect(await p.usuario('olga')).toBeDefined();
    });
  });

  it('con el registro cerrado, no se crean cuentas', async () => {
    const cerrada = await crearApp({ REGISTRO_ABIERTO: 'no' });
    try {
      await cerrada
        .pedir('get', '/cuentas/registro')
        .expect(200)
        .expect({ abierto: false });
      const r = await cerrada.registrar('temprana').expect(403);
      expect(r.body.codigo).toBe('registro-cerrado');
      expect(await cerrada.db.select().from(usuarios)).toHaveLength(0);
    } finally {
      await cerrada.cerrar();
    }
  });
});
