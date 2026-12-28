import { and, eq, sql } from 'drizzle-orm';
import { VERSION_CONSENTIMIENTO_ACUDIENTE } from '@escena/tipos';
import { artistas, canciones } from '../src/catalogo/tablas.js';
import { EquipoService } from '../src/cuentas/equipo.service.js';
import { medios } from '../src/medios/tablas.js';
import { MediosService } from '../src/medios/medios.service.js';
import { CasosService } from '../src/moderacion/casos.service.js';
import { acciones, casos, medidas } from '../src/moderacion/tablas.js';
import { CONTRASENA, crearApp, Prueba, type Creador } from './ayudas.js';

const NADIE = '00000000-0000-4000-8000-000000000999';
const DIA = 24 * 60 * 60_000;
const MEDIDA = { motivo: 'acoso', explicacion: 'Va contra las normas.' };

describe('Moderación', () => {
  let p: Prueba;
  let mod: string;
  let admin: string;
  let ana: string;
  let autora: Creador;
  let n = 0;

  beforeAll(async () => {
    p = await crearApp();
    mod = (await p.equipo('modera')).cookie;
    admin = (await p.equipo('dirige', 'administrador')).cookie;
    ana = await p.conSesion('ana');
    autora = await p.creador('autora');
  });
  afterAll(() => p.cerrar());

  const publicar = async (c: Creador, cambios: object = {}) =>
    (
      await p
        .pedir('post', '/estudio/publicaciones', {
          cookie: c.cookie,
          cuerpo: { texto: `Texto número ${++n}`, ...cambios },
        })
        .expect(201)
    ).body.id as string;
  const reportar = (cookie: string, cuerpo: object) =>
    p.pedir('post', '/reportes', {
      cookie,
      cuerpo: { motivo: 'acoso', ...cuerpo },
    });
  const casoDe = async (objetoId: string) => {
    const filas = await p.db
      .select()
      .from(casos)
      .where(and(eq(casos.objetoId, objetoId), eq(casos.estado, 'abierto')));
    return filas[0]!;
  };
  const decidir = (cookie: string, id: string, cuerpo: object) =>
    p.pedir('post', `/moderacion/casos/${id}`, { cookie, cuerpo });
  const seVe = async (id: string) =>
    (await p.pedir('get', `/publicaciones/${id}`)).status === 200;
  /** Publica, reporta y devuelve la publicación con su caso. */
  const reportada = async (c = autora, motivo = 'acoso') => {
    const id = await publicar(c);
    await reportar(ana, { tipo: 'publicacion', id, motivo }).expect(204);
    return { id, caso: await casoDe(id) };
  };

  it('nadie fuera del equipo entra a ninguna ruta del panel', async () => {
    const { caso } = await reportada();
    const rutas: ['get' | 'post' | 'delete', string][] = [
      ['get', '/moderacion/panel'],
      ['get', '/moderacion/registro'],
      ['get', '/moderacion/casos'],
      ['get', `/moderacion/casos/${caso.id}`],
      ['post', `/moderacion/casos/${caso.id}`],
      ['get', `/moderacion/casos/${caso.id}/archivos/0`],
      ['get', '/moderacion/apelaciones'],
      ['post', `/moderacion/apelaciones/${NADIE}`],
      ['get', '/moderacion/creadores'],
      ['post', `/moderacion/creadores/${autora.id}`],
      ['get', `/moderacion/creadores/${autora.id}/canciones/${NADIE}`],
      ['get', '/moderacion/codigos'],
      ['post', '/moderacion/codigos'],
      ['get', '/moderacion/menores'],
      ['post', `/moderacion/menores/${NADIE}/reenviar`],
      ['get', '/moderacion/equipo'],
      ['post', '/moderacion/equipo'],
      ['delete', `/moderacion/equipo/${NADIE}`],
    ];
    for (const [metodo, ruta] of rutas) {
      expect((await p.pedir(metodo, ruta)).status, ruta).toBe(401);
      for (const cookie of [ana, autora.cookie])
        expect((await p.pedir(metodo, ruta, { cookie })).status, ruta).toBe(
          403,
        );
    }
    // Y lo de administración tampoco lo ve quien solo modera.
    for (const [metodo, ruta] of rutas.slice(-5))
      expect((await p.pedir(metodo, ruta, { cookie: mod })).status, ruta).toBe(
        403,
      );
  });

  it('varios reportes de lo mismo son un solo caso, con copia de lo que decía', async () => {
    const { id, caso } = await reportada();
    await reportar(await p.conSesion('otra'), {
      tipo: 'publicacion',
      id,
      motivo: 'odio',
      detalle: 'Mira el segundo párrafo',
    }).expect(204);
    const d = await p.leer(`/moderacion/casos/${caso.id}`, mod);
    expect(d).toMatchObject({
      reportes: 2,
      autor: 'autora',
      estado: 'abierto',
      impedimento: null,
      puedeIndefinida: false,
    });
    expect(d.contenido.texto).toContain('Texto número');
    // No se dice quién reportó ni el correo de nadie.
    expect(JSON.stringify(d)).not.toMatch(/otra|"ana"|@correo\.com/);
  });

  it('descartar deja todo igual y no avisa a nadie', async () => {
    const { id, caso } = await reportada();
    const antes = (await p.correos('autora@correo.com')).length;
    await decidir(mod, caso.id, { decision: 'descartar' }).expect(204);
    expect(await seVe(id)).toBe(true);
    expect(await p.correos('autora@correo.com')).toHaveLength(antes);
    // Un caso se decide una sola vez.
    await decidir(mod, caso.id, { decision: 'ocultar', ...MEDIDA }).expect(409);
  });

  it('ocultar: nadie lo ve, su dueño recibe el motivo y puede apelar una vez', async () => {
    const { id, caso } = await reportada();
    await decidir(mod, caso.id, { decision: 'ocultar' }).expect(400);
    await decidir(mod, caso.id, { decision: 'ocultar', ...MEDIDA }).expect(204);
    expect(await seVe(id)).toBe(false);

    const token = await p.codigo('autora@correo.com', 'Ocultamos');
    const ver = (t: string) =>
      p.pedir('post', '/apelaciones/ver', { cuerpo: { token: t } });
    const apelar = (t: string) =>
      p.pedir('post', '/apelaciones', {
        cuerpo: { token: t, texto: 'Fue un malentendido.' },
      });
    expect((await ver(token).expect(200)).body).toMatchObject({
      tipo: 'ocultar',
      estado: 'disponible',
    });
    await ver('x'.repeat(43)).expect(400);
    await apelar(token).expect(204);
    await apelar(token).expect(400);

    const [a] = await p.leer('/moderacion/apelaciones', mod);
    expect(a.texto).toBe('Fue un malentendido.');
    const resolver = (cookie: string) =>
      p.pedir('post', `/moderacion/apelaciones/${a.id}`, {
        cookie,
        cuerpo: { acepta: true, respuesta: 'Tienes razón.' },
      });
    // La decide otra persona, porque la hay.
    await resolver(mod).expect(403);
    await resolver(admin).expect(204);
    await resolver(admin).expect(409);
    expect(await seVe(id)).toBe(true);
    expect((await ver(token).expect(200)).body).toMatchObject({
      estado: 'aceptada',
      respuesta: 'Tienes razón.',
    });
  });

  it('un enlace vencido no apela', async () => {
    const { caso } = await reportada();
    await decidir(mod, caso.id, { decision: 'advertir', ...MEDIDA }).expect(
      204,
    );
    const token = await p.codigo('autora@correo.com', 'advertencia');
    await p.db
      .update(medidas)
      .set({ apelarHasta: new Date(Date.now() - 1000) })
      .where(eq(medidas.casoId, caso.id));
    await p
      .pedir('post', '/apelaciones', { cuerpo: { token, texto: 'Tarde' } })
      .expect(400);
    const [m] = await p.db
      .select()
      .from(medidas)
      .where(eq(medidas.casoId, caso.id));
    expect(m!.apelada).toBeNull();
  });

  describe('suspender', () => {
    let mala: Creador;
    let caso: string;
    let publicada: string;
    beforeAll(async () => {
      mala = await p.creador('mala');
      const r = await reportada(mala);
      caso = r.caso.id;
      publicada = r.id;
    });

    it('la indefinida es de administración', async () => {
      const cuerpo = { decision: 'suspender', ocultar: false, ...MEDIDA };
      await decidir(mod, caso, { ...cuerpo, duracion: 'indefinida' }).expect(
        403,
      );
      await decidir(mod, caso, { ...cuerpo, duracion: '7' }).expect(204);
    });

    it('su perfil desaparece y ella solo puede ver por qué y sus datos', async () => {
      await p.pedir('get', '/artistas/mala').expect(404);
      const { cookie } = mala;
      expect(await p.leer('/cuentas/yo', cookie)).toMatchObject({
        estado: 'suspendida',
        suspendidaHasta: expect.any(String),
      });
      expect(await p.leer('/medidas', cookie)).toHaveLength(1);
      const datos = await p.leer('/cuentas/yo/datos', cookie);
      expect(datos.medidasQueRecibiste).toHaveLength(1);
      const r = await p
        .pedir('post', '/estudio/publicaciones', {
          cookie,
          cuerpo: { texto: 'Sigo aquí' },
        })
        .expect(403);
      expect(r.body.codigo).toBe('cuenta-suspendida');
      await reportar(cookie, { tipo: 'artista', id: autora.id }).expect(403);
    });

    it('al cumplirse el tiempo vuelve sola', async () => {
      const s = p.app.get(CasosService);
      await s.levantarVencidas(new Date(Date.now() + 6 * DIA));
      expect((await p.usuario('mala'))!.suspendida).toBe(true);
      await s.levantarVencidas(new Date(Date.now() + 8 * DIA));
      expect((await p.usuario('mala'))!.suspendida).toBe(false);
      await p.leer('/artistas/mala');
      expect(await seVe(publicada)).toBe(true);
    });

    it('levantar una suspensión no levanta otra que sigue en pie', async () => {
      const uno = await reportada(mala);
      const dos = await reportada(mala);
      const cuerpo = { decision: 'suspender', ocultar: true, ...MEDIDA };
      await decidir(mod, uno.caso.id, { ...cuerpo, duracion: '7' }).expect(204);
      await decidir(mod, dos.caso.id, { ...cuerpo, duracion: '30' }).expect(
        204,
      );
      await p.app
        .get(CasosService)
        .levantarVencidas(new Date(Date.now() + 8 * DIA));
      expect((await p.usuario('mala'))!.suspendida).toBe(true);
      await p.app
        .get(CasosService)
        .levantarVencidas(new Date(Date.now() + 31 * DIA));
      expect((await p.usuario('mala'))!.suspendida).toBe(false);
      // Lo que además se ocultó, sigue oculto.
      expect(await seVe(uno.id)).toBe(false);
    });
  });

  describe('contenido sexual con menores', () => {
    let foto: string;
    let id: string;
    let caso: typeof casos.$inferSelect;
    beforeAll(async () => {
      foto = await p.medio(autora.cookie, 'imagen');
      id = await publicar(autora, { fotoId: foto, fotoDescripcion: 'Foto' });
      await reportar(ana, {
        tipo: 'publicacion',
        id,
        motivo: 'menores',
        detalle: 'Es grave',
      }).expect(204);
      caso = await casoDe(id);
    });
    const archivo = (cookie: string, encabezados: Record<string, string>) =>
      p
        .pedir('get', `/moderacion/casos/${caso.id}/archivos/0`, { cookie })
        .set(encabezados);
    const DEL_PANEL = {
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Dest': 'empty',
    };

    it('se oculta de inmediato y avisa a administración sin detalles', async () => {
      expect(await seVe(id)).toBe(false);
      const [correo] = await p.correos('dirige@correo.com');
      expect(correo!.asunto).toContain('urgente');
      expect(JSON.stringify(correo)).not.toMatch(/menores|autora|Es grave/);
      const [primero] = await p.leer('/moderacion/casos', admin);
      expect(primero.id).toBe(caso.id);
    });

    it('quien modera sabe que existe, pero no lo ve ni lo decide', async () => {
      const d = await p.leer(`/moderacion/casos/${caso.id}`, mod);
      expect(d).toMatchObject({ archivos: [], archivosReservados: 1 });
      expect(d.contenido.texto).toBe('');
      expect(JSON.stringify(d)).not.toContain('Es grave');
      await archivo(mod, DEL_PANEL).expect(403);
      await decidir(mod, caso.id, { decision: 'descartar' }).expect(403);
    });

    it('solo se ve dentro del panel, sin dirección que guardar, y queda anotado', async () => {
      const d = await p.leer(`/moderacion/casos/${caso.id}`, admin);
      expect(d.archivos).toEqual([
        {
          clase: 'imagen',
          url: `/api/moderacion/casos/${caso.id}/archivos/0`,
        },
      ]);
      // Ni una dirección firmada ni la clave del archivo.
      expect(JSON.stringify(d)).not.toContain(caso.archivos[0]!.clave);
      // Abrirlo en una pestaña, desde otro sitio o sin decir de dónde: no.
      await archivo(admin, {}).expect(403);
      await archivo(admin, {
        ...DEL_PANEL,
        'Sec-Fetch-Dest': 'document',
      }).expect(403);
      await archivo(admin, {
        ...DEL_PANEL,
        'Sec-Fetch-Site': 'none',
      }).expect(403);
      const vistas = () =>
        p.db
          .select()
          .from(acciones)
          .where(
            and(
              eq(acciones.casoId, caso.id),
              eq(acciones.accion, 'Vio una imagen'),
            ),
          );
      expect(await vistas()).toHaveLength(0);
      // En la prueba el worker no deja un archivo real: basta con que pase los permisos.
      const r = await archivo(admin, DEL_PANEL);
      expect([200, 404]).toContain(r.status);
      expect(await vistas()).toHaveLength(1);
    });

    it('la prueba se conserva aunque la autora lo borre', async () => {
      await p
        .pedir('delete', `/estudio/publicaciones/${id}`, {
          cookie: autora.cookie,
        })
        .expect(204);
      await p.app.get(MediosService).limpiar();
      const [m] = await p.db.select().from(medios).where(eq(medios.id, foto));
      expect(m?.retenido).toBe(true);
      await decidir(admin, caso.id, {
        decision: 'suspender',
        duracion: '7',
        ocultar: true,
        ...MEDIDA,
        motivo: 'menores',
      }).expect(409);
    });

    it('confirmado, no se borra a los 6 meses; lo demás sí', async () => {
      const otra = await p.creador('conservada');
      const grave = await reportada(otra, 'menores');
      const comun = await reportada(otra);
      await decidir(admin, grave.caso.id, {
        decision: 'ocultar',
        ...MEDIDA,
        motivo: 'menores',
      }).expect(204);
      await decidir(mod, comun.caso.id, { decision: 'descartar' }).expect(204);
      await p.app
        .get(CasosService)
        .borrarViejos(new Date(Date.now() + 200 * DIA));
      const quedan = (await p.db.select().from(casos)).map((c) => c.id);
      expect(quedan).toContain(grave.caso.id);
      expect(quedan).not.toContain(comun.caso.id);
    });

    it('reportes falsos repetidos dejan de ocultar solos', async () => {
      const troll = await p.conSesion('troll');
      const otra = await p.creador('victima');
      for (let i = 0; i < 3; i++) {
        const de = await publicar(otra);
        const cuerpo = { tipo: 'publicacion', id: de, motivo: 'menores' };
        await reportar(troll, cuerpo).expect(204);
        expect(await seVe(de)).toBe(false);
        await decidir(admin, (await casoDe(de)).id, {
          decision: 'descartar',
        }).expect(204);
        expect(await seVe(de)).toBe(true);
        // Ya revisado: reportarlo otra vez no lo vuelve a esconder.
        await reportar(ana, cuerpo).expect(204);
        expect(await seVe(de)).toBe(true);
      }
      const cuarta = await publicar(otra);
      await reportar(troll, {
        tipo: 'publicacion',
        id: cuarta,
        motivo: 'menores',
      }).expect(204);
      expect(await seVe(cuarta)).toBe(true);
      expect((await casoDe(cuarta)).urgente).toBe(true);
    });

    it('quien modera no puede usar ese motivo por su cuenta', async () => {
      const { caso: comun } = await reportada();
      await decidir(mod, comun.id, {
        decision: 'ocultar',
        ...MEDIDA,
        motivo: 'menores',
      }).expect(403);
    });
  });

  it('una canción marcada por moderación no la desmarca su artista, y oculta no suena', async () => {
    const audio = await p.medio(autora.cookie, 'cancion');
    const { body: l } = await p
      .pedir('post', '/estudio/lanzamientos', {
        cookie: autora.cookie,
        cuerpo: { medios: [audio] },
      })
      .expect(201);
    await p.db.execute(
      sql`update lanzamientos set estado = 'publicado' where id = ${l.id}`,
    );
    const id = l.canciones[0].id as string;
    const caso = async (motivo: string) => {
      await reportar(ana, { tipo: 'cancion', id, motivo }).expect(204);
      return (await casoDe(id)).id;
    };
    await decidir(mod, await caso('explicito'), {
      decision: 'explicito',
      ...MEDIDA,
      motivo: 'explicito',
    }).expect(204);
    await p
      .pedir('patch', `/estudio/canciones/${id}`, {
        cookie: autora.cookie,
        cuerpo: { explicito: false },
      })
      .expect(409);
    // Ana no activó lo explícito: ya no la ve. Se comprueba el retiro en la base.
    const [c] = await p.db.select().from(canciones).where(eq(canciones.id, id));
    expect(c).toMatchObject({ explicito: true, explicitoFijo: true });
    const slug = c!.slug;
    await p.leer(`/artistas/autora/canciones/${slug}`);
    await decidir(mod, await caso('derechos'), {
      decision: 'ocultar',
      ...MEDIDA,
      motivo: 'derechos',
    }).expect(204);
    await p.pedir('get', `/artistas/autora/canciones/${slug}`).expect(404);
    const [correo] = await p.correos('autora@correo.com');
    expect(correo!.asunto).toContain('derechos de autor');
    // Su dueña la sigue viendo en el estudio, marcada como retirada.
    const mia = await p.leer(`/estudio/lanzamientos/${l.id}`, autora.cookie);
    expect(mia.canciones[0].retirada).toBe(true);
  });

  it('en una conversación se actúa sobre la otra persona, y solo se lee lo copiado', async () => {
    const a = await p.creador('emisor');
    const b = await p.creador('receptor');
    const { body } = await p.pedir('post', '/estudio/mensajes', {
      cookie: a.cookie,
      cuerpo: { artistaId: b.id, texto: 'Mensaje feo' },
    });
    const { id } = body;
    await reportar(b.cookie, { tipo: 'conversacion', id }).expect(204);
    const caso = await casoDe(id);
    const d = await p.leer(`/moderacion/casos/${caso.id}`, mod);
    expect(d.autor).toBe('emisor');
    expect(d.detalles[0].copia).toMatchObject([{ texto: 'Mensaje feo' }]);
    await decidir(mod, caso.id, { decision: 'ocultar', ...MEDIDA }).expect(409);
    // La otra persona también puede reportar: es otro caso, sobre quien corresponde.
    await reportar(a.cookie, { tipo: 'conversacion', id }).expect(204);
    const deLos2 = await p.db
      .select()
      .from(casos)
      .where(eq(casos.objetoId, id));
    expect(
      deLos2.map((c) => c.autorNombre!).sort((x, y) => x.localeCompare(y)),
    ).toEqual(['emisor', 'receptor']);
  });

  it('nadie decide sobre lo suyo, y al equipo no se le suspende', async () => {
    const [u] = [await p.usuario('modera')];
    const { body } = await p
      .pedir('post', '/playlists', {
        cookie: mod,
        cuerpo: { nombre: 'Mi lista', publica: true },
      })
      .expect(201);
    await reportar(ana, { tipo: 'playlist', id: body.id }).expect(204);
    const caso = await casoDe(body.id);
    expect(caso.autorId).toBe(u!.id);
    await decidir(mod, caso.id, { decision: 'descartar' }).expect(403);
    const otra = (await p.equipo('colega')).cookie;
    await decidir(otra, caso.id, { decision: 'descartar' }).expect(403);
    await decidir(admin, caso.id, {
      decision: 'suspender',
      duracion: '7',
      ocultar: false,
      ...MEDIDA,
    }).expect(409);
    await decidir(admin, caso.id, { decision: 'ocultar', ...MEDIDA }).expect(
      204,
    );
    await p.pedir('get', `/playlists/${body.id}`, { cookie: ana }).expect(404);
  });

  it('verificar: aprobar publica, rechazar explica y se puede volver a pedir', async () => {
    const nuevo = await p.creador('nuevo', { verificado: false });
    const [fila] = (await p.leer('/moderacion/creadores', mod)).filter(
      (c: { id: string }) => c.id === nuevo.id,
    );
    expect(fila).toMatchObject({
      usuario: 'nuevo',
      confirmo: expect.any(String),
    });
    expect(JSON.stringify(fila)).not.toContain('@correo.com');
    const resolver = (cuerpo: object) =>
      p.pedir('post', `/moderacion/creadores/${nuevo.id}`, {
        cookie: mod,
        cuerpo,
      });
    await resolver({ aprueba: false }).expect(400);
    await resolver({ aprueba: false, explicacion: 'Falta tu foto.' }).expect(
      204,
    );
    await resolver({ aprueba: true }).expect(409);
    const [correo] = await p.correos('nuevo@correo.com');
    expect(JSON.stringify(correo)).toContain('Falta tu foto.');
    await p
      .pedir('post', '/estudio/revision', { cookie: nuevo.cookie })
      .expect(204);
    await resolver({ aprueba: true }).expect(204);
    await p.leer('/artistas/nuevo');
    // Quien está retirado no se republica pidiendo revisión.
    await p.db
      .update(artistas)
      .set({ oculto: true })
      .where(eq(artistas.id, nuevo.id));
    await p
      .pedir('post', '/estudio/revision', { cookie: nuevo.cookie })
      .expect(204);
    await p.pedir('get', '/artistas/nuevo').expect(404);
  });

  it('menores: correo tapado, reenviar anula el enlace anterior y todo queda anotado', async () => {
    await p.registrar('peque', 15).expect(202);
    await p
      .pedir('post', '/cuentas/verificar-correo', {
        cuerpo: { token: await p.codigo('peque@correo.com', 'Confirma') },
      })
      .expect(204);
    const lista = await p.leer('/moderacion/menores', admin);
    expect(lista).toMatchObject([
      { nombreUsuario: 'peque', edad: 15, estado: 'pendiente' },
    ]);
    expect(JSON.stringify(lista)).not.toMatch(/mama-peque|María/);
    await p
      .pedir('post', `/moderacion/menores/${lista[0].id}/reenviar`, {
        cookie: admin,
      })
      .expect(204);
    const { elementos } = await p.leer('/moderacion/registro', admin);
    const texto = JSON.stringify(elementos);
    expect(texto).toContain('Consultó las solicitudes de menores');
    expect(texto).toContain('Reenvió el enlace');
    expect(texto).not.toContain('peque');
  });

  it('una autorización del acudiente no levanta una suspensión', async () => {
    const peque = (await p.usuario('peque'))!;
    await p.app
      .get(EquipoService)
      .suspender(p.db, peque.id, new Date(Date.now() + DIA));
    await p.pedir('post', '/acudiente/responder', {
      cuerpo: {
        token: await p.codigo('mama-peque@correo.com'),
        decision: 'autorizar',
        certifica: true,
        versionConsentimiento: VERSION_CONSENTIMIENTO_ACUDIENTE,
      },
    });
    expect(await p.usuario('peque')).toMatchObject({
      estado: 'activa',
      suspendida: true,
    });
  });

  it('el registro no se puede cambiar ni borrar', async () => {
    await expect(
      p.db.update(acciones).set({ accion: 'Nada' }),
    ).rejects.toThrow();
    await expect(p.db.delete(acciones)).rejects.toThrow();
    // Quien modera solo ve lo suyo.
    const { elementos } = await p.leer('/moderacion/registro', mod);
    expect(new Set(elementos.map((e: { quien: string }) => e.quien))).toEqual(
      new Set(['modera']),
    );
  });

  it('nombrar pide contraseña; quitar el permiso cierra la puerta de inmediato', async () => {
    await p.conSesion('candidata');
    const nombrar = (nombreUsuario: string, contrasena = CONTRASENA) =>
      p.pedir('post', '/moderacion/equipo', {
        cookie: admin,
        cuerpo: { nombreUsuario, contrasena },
      });
    expect((await nombrar('candidata', 'no es esta 99')).status).not.toBe(204);
    await nombrar('autora').expect(409);
    await nombrar('peque').expect(400);
    await nombrar('candidata').expect(204);
    const colega = await p.equipo('saliente');
    await p
      .pedir('delete', `/moderacion/equipo/${colega.id}`, {
        cookie: admin,
        cuerpo: { contrasena: CONTRASENA },
      })
      .expect(204);
    await p
      .pedir('get', '/moderacion/panel', { cookie: colega.cookie })
      .expect(401);
    // Vuelve a ser oyente: entra sin segundo paso y sin panel.
    await p
      .pedir('get', '/moderacion/panel', {
        cookie: await p.ingresar('saliente'),
      })
      .expect(403);
  });
});
