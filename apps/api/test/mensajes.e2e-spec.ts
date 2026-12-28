import { eq } from 'drizzle-orm';
import {
  bandejaSchema,
  conversacionConSchema,
  conversacionSchema,
} from '@escena/tipos';
import { mensajes } from '../src/mensajes/tablas.js';
import { reportes } from '../src/moderacion/tablas.js';
import { CONTRASENA, crearApp, type Creador, type Prueba } from './ayudas.js';

describe('Mensajes entre creadores (e2e)', () => {
  let p: Prueba;
  let n = 0;
  beforeAll(async () => {
    p = await crearApp();
  });
  afterAll(() => p.cerrar());

  const dos = async (): Promise<[Creador, Creador]> => [
    await p.creador(`uno-${++n}`),
    await p.creador(`dos-${n}`),
  ];
  const seguir = (de: Creador, a: Creador) =>
    p.pedir('post', `/seguidos/${a.id}`, { cookie: de.cookie }).expect(204);
  const empezar = (de: Creador, a: Creador, texto = 'Hola') =>
    p.pedir('post', '/estudio/mensajes', {
      cookie: de.cookie,
      cuerpo: { artistaId: a.id, texto },
    });
  const escribir = (de: Creador, id: string, texto = 'Otra cosa') =>
    p.pedir('post', `/estudio/mensajes/${id}`, {
      cookie: de.cookie,
      cuerpo: { texto },
    });
  const responder = (de: Creador, id: string, acepta: boolean) =>
    p.pedir('post', `/estudio/mensajes/${id}/respuesta`, {
      cookie: de.cookie,
      cuerpo: { acepta },
    });
  const bandeja = async (de: Creador) =>
    bandejaSchema.parse(await p.leer('/estudio/mensajes', de.cookie));
  const leer = async (de: Creador, id: string) =>
    conversacionSchema.parse(
      await p.leer(`/estudio/mensajes/${id}`, de.cookie),
    );

  it('si se siguen mutuamente llega directo', async () => {
    const [a, b] = await dos();
    await seguir(a, b);
    await seguir(b, a);
    const { body } = await empezar(a, b).expect(201);
    const suya = await bandeja(b);
    expect(suya.solicitudes).toEqual([]);
    expect(suya.mensajes[0]).toMatchObject({
      estado: 'abierta',
      sinLeer: true,
    });
    await leer(b, body.id);
    expect((await bandeja(b)).mensajes[0]!.sinLeer).toBe(false);
    await escribir(b, body.id).expect(204);
    expect((await leer(a, body.id)).mensajes.map((m) => m.mio)).toEqual([
      true,
      false,
    ]);
  });

  it('si no, es una solicitud con un solo mensaje, y quien la envía no sabe qué pasó', async () => {
    const [a, b] = await dos();
    // Que solo uno siga al otro no basta.
    await seguir(a, b);
    const { body } = await empezar(a, b).expect(201);
    expect((await bandeja(b)).solicitudes[0]).toMatchObject({
      id: body.id,
      estado: 'recibida',
    });
    await escribir(a, body.id).expect(403);
    await empezar(a, b).expect(403);
    // Quien la envió no la puede aceptar.
    await responder(a, body.id, true).expect(400);
    const antes = await leer(a, body.id);
    await leer(b, body.id);
    await responder(b, body.id, false).expect(204);
    expect(await leer(a, body.id)).toEqual(antes);
    await p
      .pedir('get', `/estudio/mensajes/${body.id}`, { cookie: b.cookie })
      .expect(404);
    expect((await bandeja(b)).solicitudes).toEqual([]);
    const con = conversacionConSchema.parse(
      await p.leer(`/estudio/mensajes/con/${a.id}`, b.cookie),
    );
    expect(con.id).toBeNull();
  });

  it('al aceptarla los dos pueden escribir', async () => {
    const [a, b] = await dos();
    const { body } = await empezar(a, b).expect(201);
    await responder(b, body.id, true).expect(204);
    await escribir(a, body.id).expect(204);
    expect((await leer(b, body.id)).mensajes).toHaveLength(2);
  });

  it('nadie más lee ni escribe: ni oyentes, ni menores, ni otros creadores', async () => {
    const [a, b] = await dos();
    const ajeno = await p.creador('curioso');
    const { body } = await empezar(a, b, 'Esto es privado').expect(201);
    await p.sembrar();
    const oyente = await p.como('oyente-ana');
    const menor = await p.como('oyente-menor');
    const ruta = `/estudio/mensajes/${body.id}`;
    const intentos = [
      ['get', ruta, undefined],
      ['post', ruta, { texto: 'Hola' }],
      ['post', `${ruta}/respuesta`, { acepta: true }],
    ] as const;
    for (const [m, r, cuerpo] of intentos) {
      await p.pedir(m, r, { cuerpo }).expect(401);
      await p.pedir(m, r, { cookie: oyente, cuerpo }).expect(403);
      await p.pedir(m, r, { cookie: menor, cuerpo }).expect(403);
      await p.pedir(m, r, { cookie: ajeno.cookie, cuerpo }).expect(404);
    }
    const nueva = { artistaId: a.id, texto: 'Hola' };
    for (const cookie of [oyente, menor])
      await p
        .pedir('post', '/estudio/mensajes', { cookie, cuerpo: nueva })
        .expect(403);
  });

  it('bloquear corta la conversación y no se le cuenta al bloqueado', async () => {
    const [a, b] = await dos();
    await p
      .pedir('post', `/estudio/mensajes/bloqueos/${a.id}`, { cookie: b.cookie })
      .expect(204);
    // Una solicitud nueva parece enviada, pero no llega.
    const { body } = await empezar(a, b).expect(201);
    expect((await bandeja(a)).mensajes[0]).toMatchObject({ estado: 'enviada' });
    const suya = await bandeja(b);
    expect(suya.solicitudes).toEqual([]);
    expect(suya.bloqueados.map((x) => x.id)).toEqual([a.id]);
    await empezar(b, a).expect(403);
    await p
      .pedir('delete', `/estudio/mensajes/bloqueos/${a.id}`, {
        cookie: b.cookie,
      })
      .expect(204);
    // Lo que se mandó durante el bloqueo tampoco aparece después.
    expect((await bandeja(b)).solicitudes).toEqual([]);
    expect(body.id).toBeTruthy();
  });

  it('se pueden desactivar las solicitudes de quien no sigue', async () => {
    const [a, b] = await dos();
    await p
      .pedir('patch', '/estudio/mensajes/ajustes', {
        cookie: b.cookie,
        cuerpo: { recibirSolicitudes: false },
      })
      .expect(204);
    await empezar(a, b).expect(403);
    await seguir(a, b);
    await seguir(b, a);
    await empezar(a, b).expect(201);
  });

  it('una cuenta nueva solo envía cinco solicitudes al día', async () => {
    const a = await p.creador('entusiasta');
    for (let i = 0; i < 5; i++)
      await empezar(a, await p.creador(`destino-${i}`)).expect(201);
    await empezar(a, await p.creador('destino-6')).expect(403);
  });

  it('rechaza textos vacíos, enormes y campos de más', async () => {
    const [a, b] = await dos();
    await empezar(a, b, '   ').expect(400);
    await empezar(a, b, 'a'.repeat(2001)).expect(400);
    await p
      .pedir('post', '/estudio/mensajes', {
        cookie: a.cookie,
        cuerpo: { artistaId: b.id, texto: 'Hola', estado: 'aceptada' },
      })
      .expect(400);
  });

  it('solo se reporta lo propio, y queda copia de eso', async () => {
    const [a, b] = await dos();
    const ajeno = await p.creador('metido');
    const { body } = await empezar(a, b, 'Algo feo').expect(201);
    const reportar = (c: Creador) =>
      p.pedir('post', '/reportes', {
        cookie: c.cookie,
        cuerpo: { tipo: 'conversacion', id: body.id, motivo: 'acoso' },
      });
    await reportar(ajeno).expect(404);
    await reportar(b).expect(204);
    const [r] = await p.db
      .select()
      .from(reportes)
      .where(eq(reportes.objetoId, body.id));
    expect(r!.copia).toMatchObject([{ texto: 'Algo feo' }]);
  });

  it('van en "Descargar mis datos" y se borran con la cuenta, para los dos', async () => {
    const [a, b] = await dos();
    const { body } = await empezar(a, b, 'Mensaje para borrar').expect(201);
    await responder(b, body.id, true).expect(204);
    const datos = await p.leer('/cuentas/yo/datos', b.cookie);
    expect(JSON.stringify(datos)).toContain('Mensaje para borrar');
    await p
      .pedir('delete', '/cuentas/yo', {
        cookie: a.cookie,
        cuerpo: { contrasena: CONTRASENA },
      })
      .expect(204);
    expect((await bandeja(b)).mensajes).toEqual([]);
    expect(
      await p.db
        .select()
        .from(mensajes)
        .where(eq(mensajes.conversacionId, body.id)),
    ).toEqual([]);
  });
});
