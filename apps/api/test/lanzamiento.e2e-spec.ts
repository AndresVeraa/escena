import { eq } from 'drizzle-orm';
import { MediosService } from '../src/medios/medios.service.js';
import { consentimientos, usuarios } from '../src/cuentas/tablas.js';
import { TERMINOS_VIGENTES } from '../src/cuentas/cuentas.service.js';
import { FallasService } from '../src/fallas/fallas.module.js';
import { fallas } from '../src/fallas/tablas.js';
import { InvitacionesService } from '../src/invitaciones/invitaciones.module.js';
import { codigosFundador } from '../src/invitaciones/tablas.js';
import { cookieDe, crearApp, solicitudCreador, type Prueba } from './ayudas.js';

describe('Registro con código de fundador', () => {
  let p: Prueba;
  beforeAll(async () => {
    p = await crearApp({
      REGISTRO_ABIERTO: 'con-codigo',
      REGISTRO_MENORES: 'no',
    });
  });
  afterAll(() => p.cerrar());

  const nuevo = () => p.app.get(InvitacionesService).crear('prueba');
  const confirmar = async (correo: string) =>
    p
      .pedir('post', '/cuentas/verificar-correo', {
        cuerpo: { token: await p.codigo(correo, 'Confirma') },
      })
      .expect(204);

  it('la web sabe que hace falta un código', async () => {
    expect(await p.leer('/cuentas/registro')).toEqual({
      registro: 'con-codigo',
      menores: false,
    });
  });

  it('sin código, con uno inventado o con uno vencido no se crea nada', async () => {
    const vencido = await nuevo();
    await p.db.update(codigosFundador).set({ venceEn: new Date(0) });
    for (const cambios of [
      {},
      { codigo: 'AAAA-BBBB-CCCC' },
      { codigo: vencido },
    ]) {
      const r = await p.registrar('sincodigo', 25, cambios).expect(400);
      expect(r.body.codigo).toBe('codigo-invalido');
    }
    expect(await p.usuario('sincodigo')).toBeUndefined();
  });

  it('un código inválido responde igual exista o no el correo', async () => {
    await p.registrar('existe', 25, { codigo: await nuevo() }).expect(202);
    const con = await p.registrar('otra', 25, {
      codigo: 'AAAA-BBBB-CCCC',
      correo: 'existe@correo.com',
    });
    const sin = await p.registrar('otra', 25, { codigo: 'AAAA-BBBB-CCCC' });
    expect([con.status, con.body]).toEqual([sin.status, sin.body]);
  });

  it('un menor no puede crear cuenta, ni con código, y no se guarda nada', async () => {
    const codigo = await nuevo();
    const r = await p.registrar('menor', 16, { codigo }).expect(403);
    expect(r.body.codigo).toBe('solo-adultos');
    expect(await p.usuario('menor')).toBeUndefined();
    expect(await p.correos('mama-menor@correo.com')).toHaveLength(0);
    // Y el código sigue libre.
    await p.registrar('mayor', 25, { codigo }).expect(202);
  });

  it('el código se escribe una vez: al crear el perfil queda verificado', async () => {
    const codigo = await nuevo();
    // En minúsculas y con espacios, como lo escribiría alguien en el celular.
    await p
      .registrar('luna', 25, { codigo: ` ${codigo.toLowerCase()} ` })
      .expect(202);
    await confirmar('luna@correo.com');
    const cookie = await p.ingresar('luna');
    expect(await p.leer('/estudio/solicitud', cookie)).toEqual({
      invitado: true,
    });
    const r = await p
      .pedir('post', '/estudio/solicitud', {
        cookie,
        cuerpo: solicitudCreador('luna'),
      })
      .expect(201);
    expect(r.body).toMatchObject({
      verificacion: 'verificado',
      fundador: true,
    });
    // Ya gastado: ni para otra cuenta ni para otro perfil.
    await p.registrar('copiona', 25, { codigo }).expect(400);
    await p
      .pedir('get', '/estudio/solicitud', { cookie: cookieDe(r) })
      .expect(403);
  });

  it('un código apartado no sirve para otra persona, ni al registrarse ni en el estudio', async () => {
    const codigo = await nuevo();
    await p.registrar('duena', 25, { codigo }).expect(202);
    await confirmar('duena@correo.com');
    await p.registrar('intrusa', 25, { codigo }).expect(400);
    await p.registrar('vecina', 25, { codigo: await nuevo() }).expect(202);
    await confirmar('vecina@correo.com');
    const r = await p
      .pedir('post', '/estudio/solicitud', {
        cookie: await p.ingresar('vecina'),
        cuerpo: solicitudCreador('vecina', { codigo }),
      })
      .expect(400);
    expect(r.body.codigo).toBe('codigo-invalido');
  });

  it('quien escribió mal su correo puede empezar otra vez con el mismo código', async () => {
    const codigo = await nuevo();
    await p
      .registrar('pedro', 25, { codigo, correo: 'pedor@correo.com' })
      .expect(202);
    const viejo = await p.codigo('pedor@correo.com', 'Confirma');
    await p.registrar('pedro', 25, { codigo }).expect(202);
    expect((await p.usuario('pedro'))?.email).toBe('pedro@correo.com');
    // El enlace anterior ya no crea una segunda cuenta.
    await p
      .pedir('post', '/cuentas/verificar-correo', { cuerpo: { token: viejo } })
      .expect(400);
    await confirmar('pedro@correo.com');
    await p.registrar('pedro2', 25, { codigo }).expect(400);
  });

  it('dos registros al mismo tiempo con un código dejan una sola cuenta', async () => {
    const codigo = await nuevo();
    await Promise.all(
      ['rapida', 'veloz'].map((n) => p.registrar(n, 25, { codigo })),
    );
    const cuentas = [await p.usuario('rapida'), await p.usuario('veloz')];
    expect(cuentas.filter(Boolean)).toHaveLength(1);
  });

  it('el código no deja tomar la cuenta de otra persona', async () => {
    const codigo = await nuevo();
    await p
      .registrar('ladrona', 25, { codigo, correo: 'luna@correo.com' })
      .expect(202);
    expect(await p.usuario('ladrona')).toBeUndefined();
    expect((await p.usuario('luna'))?.email).toBe('luna@correo.com');
  });
});

describe('Términos de uso, cuando lleguen', () => {
  const TERMINOS = {
    version: '2027-01-15',
    casilla: 'Acepto los términos de uso.',
    apartados: [],
  };
  it('sin aceptarlos no hay cuenta, y al aceptarlos queda la prueba', async () => {
    const p = await crearApp(
      {},
      [],
      [{ token: TERMINOS_VIGENTES, valor: TERMINOS }],
    );
    try {
      await p.registrar('sinleer').expect(400);
      await p.registrar('sinleer', 25, { terminos: '2020-01-01' }).expect(400);
      expect(await p.usuario('sinleer')).toBeUndefined();
      await p.registrar('leida', 25, { terminos: '2027-01-15' }).expect(202);
      const pruebas = await p.db
        .select()
        .from(consentimientos)
        .where(eq(consentimientos.tipo, 'terminos'));
      expect(pruebas).toHaveLength(1);
      expect(pruebas[0]).toMatchObject({
        version: '2027-01-15',
        textos: { casilla: TERMINOS.casilla },
      });
    } finally {
      await p.cerrar();
    }
  });
});

describe('Contar una falla', () => {
  let p: Prueba;
  let ana: string;
  const FALLA = {
    texto: 'No puedo subir la portada',
    pagina: '/estudio/subir',
    pantalla: '390×844',
  };
  beforeAll(async () => {
    p = await crearApp();
    ana = await p.conSesion('ana');
  });
  afterAll(() => p.cerrar());

  it('exige sesión, y leerlas exige ser del equipo', async () => {
    await p.pedir('post', '/fallas', { cuerpo: FALLA }).expect(401);
    await p.pedir('get', '/moderacion/fallas').expect(401);
    await p.pedir('get', '/moderacion/fallas', { cookie: ana }).expect(403);
    await p
      .pedir('post', `/moderacion/fallas/${crypto.randomUUID()}/resuelta`, {
        cookie: ana,
      })
      .expect(403);
  });

  it('no acepta campos de más ni direcciones con datos', async () => {
    for (const cambio of [
      { usuarioId: crypto.randomUUID() },
      { pagina: '/restablecer#secreto' },
      { pagina: '/buscar?q=algo' },
      { pagina: 'https://otra.co' },
      { texto: '  ' },
      { texto: 'x'.repeat(1001) },
    ])
      await p
        .pedir('post', '/fallas', {
          cookie: ana,
          cuerpo: { ...FALLA, ...cambio },
        })
        .expect(400);
  });

  it('llega al panel, se resuelve, y su dueña la ve en sus datos', async () => {
    await p
      .pedir('post', '/fallas', { cookie: ana, cuerpo: FALLA })
      .expect(204);
    const { cookie } = await p.equipo('mode');
    const [falla] = await p.leer('/moderacion/fallas', cookie);
    expect(falla).toMatchObject({
      texto: FALLA.texto,
      pagina: FALLA.pagina,
      usuario: 'ana',
      resueltaEn: null,
    });
    expect(JSON.stringify(falla)).not.toContain('ana@correo.com');
    expect((await p.leer('/moderacion/panel', cookie)).fallas).toBe(1);
    const resolver = () =>
      p.pedir('post', `/moderacion/fallas/${falla.id}/resuelta`, { cookie });
    await resolver().expect(204);
    await resolver().expect(404);
    expect((await p.leer('/moderacion/panel', cookie)).fallas).toBe(0);
    const datos = await p.leer('/cuentas/yo/datos', ana);
    expect(datos.fallasQueContaste).toHaveLength(1);
    // Las resueltas se borran a los seis meses.
    await p.app
      .get(FallasService)
      .borrarViejas(new Date(Date.now() + 181 * 86_400_000));
    expect(await p.db.select().from(fallas)).toHaveLength(0);
  });

  it('se borran con la cuenta y tienen un tope al día', async () => {
    const leo = await p.conSesion('leo');
    for (let i = 0; i < 20; i++)
      await p
        .pedir('post', '/fallas', { cookie: leo, cuerpo: FALLA })
        .expect(204);
    await p
      .pedir('post', '/fallas', { cookie: leo, cuerpo: FALLA })
      .expect(429);
    await p.db.delete(usuarios).where(eq(usuarios.name, 'leo'));
    expect(await p.db.select().from(fallas)).toHaveLength(0);
  });
});

describe('La base puede dormir', () => {
  it('el worker pregunta y pregunta, y la base solo se toca si alguien subió algo', async () => {
    const p = await crearApp();
    try {
      const { cookie } = await p.creador('sonora');
      const tomar = vi.spyOn(p.app.get(MediosService), 'tomar');
      const preguntar = (estado: number) =>
        p
          .pedir('post', '/interno/medios/tomar', {
            bearer: p.secretoWorker,
            origen: null,
          })
          .expect(estado);
      await preguntar(204);
      expect(tomar).toHaveBeenCalledTimes(1);
      // Leer páginas tampoco cuenta como cambio.
      await p.leer('/estudio/yo', cookie);
      for (let i = 0; i < 10; i++) await preguntar(204);
      expect(tomar).toHaveBeenCalledTimes(1);
      // Al subir algo, el trabajo sale en la siguiente pregunta.
      await p.medio(cookie, 'imagen', { procesar: false });
      await preguntar(200);
    } finally {
      await p.cerrar();
    }
  });
});
