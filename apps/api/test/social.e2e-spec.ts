import { eq } from 'drizzle-orm';
import {
  comunidadArtistaSchema,
  paginaComentariosSchema,
  paginaNotificacionesSchema,
  paginaPublicacionesSchema,
  publicacionSchema,
  type Publicacion,
} from '@escena/tipos';
import { usuarios } from '../src/cuentas/tablas.js';
import { publicaciones } from '../src/social/tablas.js';
import { crearApp, type Prueba } from './ayudas.js';

const NADIE = '00000000-0000-4000-8000-000000000000';

describe('Social: seguir, publicaciones, comentarios y avisos', () => {
  let p: Prueba;
  let ana: string;
  let luis: string;
  let menor: string;
  let artista: string;
  /** Publicaciones de Camilo Ríos, de la más nueva a la más vieja. */
  let deCamilo: Publicacion[];
  const idDe = async (slug: string): Promise<string> =>
    (await p.leer(`/artistas/${slug}`)).id;

  beforeAll(async () => {
    p = await crearApp();
    await p.sembrar();
    [ana, luis, menor, artista] = [
      await p.como('oyente-ana'),
      await p.como('oyente-luis'),
      await p.como('oyente-menor'),
      await p.como('artista-prueba'),
    ];
    const c = await p.leer(`/comunidad/${await idDe('camilo-rios')}`);
    deCamilo = comunidadArtistaSchema.parse(c).publicaciones.elementos;
  });
  afterAll(() => p.cerrar());

  it('sin sesión responde 401 en todo lo que es personal', async () => {
    const [publicacion] = deCamilo;
    const id = publicacion!.id;
    for (const [metodo, ruta] of [
      ['get', '/inicio'],
      ['get', '/inicio/fechas'],
      ['get', '/seguidos'],
      ['post', `/seguidos/${id}`],
      ['delete', `/seguidos/${id}`],
      ['post', `/publicaciones/${id}/reaccion`],
      ['delete', `/publicaciones/${id}/reaccion`],
      ['post', `/publicaciones/${id}/comentarios`],
      ['delete', `/comentarios/${id}`],
      ['post', `/comentarios/${id}/reaccion`],
      ['get', '/notificaciones'],
      ['get', '/notificaciones/sin-leer'],
      ['post', '/notificaciones/leidas'],
      ['post', `/notificaciones/${id}/leida`],
      ['post', '/reportes'],
    ] as const)
      await p.pedir(metodo, ruta, { cuerpo: { texto: 'x' } }).expect(401);
  });

  describe('seguir', () => {
    it('sigue, no se repite, y deja de seguir', async () => {
      const id = await idDe('dj-catumare');
      const seguidores = async () =>
        (await p.leer(`/comunidad/${id}`)).seguidores;
      expect(await seguidores()).toBe(0);
      for (let i = 0; i < 2; i++)
        await p.pedir('post', `/seguidos/${id}`, { cookie: ana }).expect(204);
      expect(await seguidores()).toBe(1);
      const lista = await p.leer<{ slug: string }[]>('/seguidos', ana);
      expect(lista[0]?.slug).toBe('dj-catumare');
      // Lo de Ana no cambia lo de Luis.
      const deLuis = await p.leer<{ slug: string }[]>('/seguidos', luis);
      expect(deLuis.map((a) => a.slug)).not.toContain('dj-catumare');
      await p.pedir('delete', `/seguidos/${id}`, { cookie: ana }).expect(204);
      expect(await seguidores()).toBe(0);
      await p.pedir('post', `/seguidos/${NADIE}`, { cookie: ana }).expect(404);
      await p.pedir('post', '/seguidos/no-es-id', { cookie: ana }).expect(400);
    });
  });

  describe('inicio', () => {
    it('trae solo a quienes sigue, en orden cronológico', async () => {
      const { elementos } = paginaPublicacionesSchema.parse(
        await p.leer('/inicio', luis),
      );
      expect(new Set(elementos.map((e) => e.artista.slug))).toEqual(
        new Set(['camilo-rios', 'los-del-malecon']),
      );
      const fechas = elementos.map((e) => e.fecha);
      expect(fechas).toEqual([...fechas].sort().reverse());
    });

    it('se pide por partes sin repetir ni saltarse nada', async () => {
      const artistaId = await idDe('dj-catumare');
      const fecha = new Date('2026-01-01T12:00:00Z');
      // 23 con la misma fecha exacta: el desempate es el id.
      await p.db.insert(publicaciones).values(
        Array.from({ length: 23 }, (_, i) => ({
          artistaId,
          fecha,
          texto: `n${i}`,
        })),
      );
      const vistas: string[] = [];
      let antes = '';
      for (let i = 0; i < 5; i++) {
        const { publicaciones: pagina } = await p.leer(
          `/comunidad/${artistaId}${antes && `?antes=${antes}`}`,
        );
        vistas.push(...pagina.elementos.map((e: Publicacion) => e.id));
        antes = pagina.siguiente;
        if (!antes) break;
      }
      expect(vistas).toHaveLength(23);
      expect(new Set(vistas).size).toBe(23);
      await p.pedir('get', `/comunidad/${artistaId}?antes=hoy`).expect(400);
    });

    it('muestra las próximas fechas de los artistas que sigue', async () => {
      const fechas = await p.leer('/inicio/fechas', luis);
      expect(fechas[0].artista.slug).toBe('camilo-rios');
      expect(fechas).toHaveLength(3);
    });
  });

  describe('publicaciones', () => {
    it('la explícita llega vacía a quien no puede verla, y no existe para un menor', async () => {
      const explicita = deCamilo.find((x) => x.explicita)!;
      expect(explicita).toMatchObject({
        bloqueo: 'cuenta',
        texto: '',
        audio: null,
        foto: null,
      });
      const ruta = `/publicaciones/${explicita.id}`;
      await p.pedir('get', ruta, { cookie: menor }).expect(404);
      await p.pedir('get', `${ruta}/comentarios`).expect(404);
      await p
        .pedir('post', `${ruta}/comentarios`, {
          cookie: ana,
          cuerpo: { texto: 'hola' },
        })
        .expect(404);
      const inicio = await p.leer('/inicio', menor);
      expect(
        inicio.elementos.some((e: Publicacion) => e.id === explicita.id),
      ).toBe(false);
    });

    it('la nota de voz trae su audio y no es una canción del catálogo', () => {
      const nota = deCamilo.find((x) => x.audio?.publicacionId);
      expect(nota?.audio).toMatchObject({
        titulo: 'Idea sin nombre',
        publicacionId: nota?.id,
      });
    });

    it('cada persona reacciona una vez', async () => {
      const id = deCamilo[0]!.id;
      const ver = async (cookie?: string) =>
        publicacionSchema.parse(await p.leer(`/publicaciones/${id}`, cookie));
      const antes = await ver(artista);
      expect(antes.miReaccion).toBe(false);
      for (let i = 0; i < 2; i++)
        await p
          .pedir('post', `/publicaciones/${id}/reaccion`, { cookie: artista })
          .expect(204);
      const despues = await ver(artista);
      expect(despues.reacciones).toBe(antes.reacciones + 1);
      expect(despues.miReaccion).toBe(true);
      expect((await ver()).miReaccion).toBe(false);
      await p
        .pedir('delete', `/publicaciones/${id}/reaccion`, { cookie: artista })
        .expect(204);
      expect((await ver(artista)).reacciones).toBe(antes.reacciones);
    });
  });

  describe('comentarios', () => {
    const comentar = (id: string, cookie: string, cuerpo: object) =>
      p.pedir('post', `/publicaciones/${id}/comentarios`, { cookie, cuerpo });

    it('se leen con sus respuestas y la marca "Artista", sin datos de la cuenta', async () => {
      const cuerpo = await p.leer(
        `/publicaciones/${deCamilo[0]!.id}/comentarios`,
      );
      const { elementos } = paginaComentariosSchema.parse(cuerpo);
      const deAna = elementos.find((c) => c.autor.nombre === 'oyente-ana')!;
      expect(deAna.respuestas.map((r) => r.autor)).toEqual([
        { nombre: 'Camilo Ríos', esArtista: true },
        { nombre: 'oyente-menor', esArtista: false },
      ]);
      expect(JSON.stringify(cuerpo)).not.toMatch(/escena\.test|usuarioId/);
    });

    it('nadie borra el comentario de otra persona, ni el artista ni moderación', async () => {
      const id = deCamilo[0]!.id;
      const { body } = await comentar(id, ana, {
        texto: '  Qué <b>bueno</b>  ',
      }).expect(201);
      expect(body).toMatchObject({ texto: 'Qué <b>bueno</b>', mio: true });
      const ruta = `/comentarios/${body.id}`;
      for (const cookie of [luis, artista, await p.como('mod-prueba')])
        await p.pedir('delete', ruta, { cookie }).expect(403);
      await p.pedir('post', `${ruta}/reaccion`, { cookie: luis }).expect(204);
      await p.pedir('delete', ruta, { cookie: ana }).expect(204);
      await p.pedir('delete', ruta, { cookie: ana }).expect(404);
    });

    it('rechaza textos vacíos, muy largos, campos de más y respuestas a otra publicación', async () => {
      const id = deCamilo[0]!.id;
      for (const cuerpo of [
        { texto: '   ' },
        { texto: 'x'.repeat(501) },
        { texto: 'hola', usuarioId: NADIE },
        { texto: 'hola', esArtista: true },
      ])
        await comentar(id, ana, cuerpo).expect(400);
      const { elementos } = await p.leer(`/publicaciones/${id}/comentarios`);
      await comentar(deCamilo[1]!.id, ana, {
        texto: 'hola',
        respuestaA: elementos[0].id,
      }).expect(404);
    });

    it('avisa al artista y a quien le respondieron, nunca a uno mismo', async () => {
      const id = deCamilo[1]!.id;
      const sinLeer = async (cookie: string) =>
        (await p.leer('/notificaciones/sin-leer', cookie)).sinLeer as number;
      const [anaAntes, artistaAntes, luisAntes] = [
        await sinLeer(ana),
        await sinLeer(artista),
        await sinLeer(luis),
      ];
      const { body } = await comentar(id, luis, { texto: 'Primero' });
      expect(await sinLeer(artista)).toBe(artistaAntes + 1);
      await comentar(id, ana, { texto: 'Hola', respuestaA: body.id });
      expect(await sinLeer(luis)).toBe(luisAntes + 1);
      await comentar(id, luis, { texto: 'Otra vez', respuestaA: body.id });
      expect(await sinLeer(luis)).toBe(luisAntes + 1);
      expect(await sinLeer(ana)).toBe(anaAntes);
    });

    it('si se bloquea una cuenta, sus comentarios dejan de verse', async () => {
      const id = deCamilo[0]!.id;
      const texto = async () =>
        JSON.stringify(await p.leer(`/publicaciones/${id}/comentarios`));
      expect(await texto()).toContain('oyente-menor');
      const estado = (e: 'activa' | 'bloqueada') =>
        p.db
          .update(usuarios)
          .set({ estado: e })
          .where(eq(usuarios.name, 'oyente-menor'));
      await estado('bloqueada');
      expect(await texto()).not.toContain('oyente-menor');
      await estado('activa');
    });

    it('limita cuántos comentarios seguidos', async () => {
      const id = deCamilo[0]!.id;
      const cookie = await p.conSesion('habladora');
      for (let i = 0; i < 20; i++)
        await comentar(id, cookie, { texto: `n${i}` }).expect(201);
      await comentar(id, cookie, { texto: 'uno más' }).expect(429);
    });
  });

  describe('notificaciones', () => {
    it('cada quien ve y marca solo las suyas', async () => {
      const deAna = paginaNotificacionesSchema.parse(
        await p.leer('/notificaciones', ana),
      );
      expect(new Set(deAna.elementos.map((n) => n.tipo))).toEqual(
        new Set(['publicacion', 'lanzamiento', 'fecha', 'respuesta']),
      );
      const una = deAna.elementos.find((n) => !n.leida)!;
      const sinLeer = async () =>
        (await p.leer('/notificaciones/sin-leer', ana)).sinLeer as number;
      const antes = await sinLeer();
      // Luis lo intenta con el id de Ana: no cambia nada.
      await p.pedir('post', `/notificaciones/${una.id}/leida`, {
        cookie: luis,
      });
      expect(await sinLeer()).toBe(antes);
      await p
        .pedir('post', `/notificaciones/${una.id}/leida`, { cookie: ana })
        .expect(204);
      expect(await sinLeer()).toBe(antes - 1);
      await p
        .pedir('post', '/notificaciones/leidas', { cookie: ana })
        .expect(204);
      expect(await sinLeer()).toBe(0);
    });

    it('a un menor no se le avisa de lo explícito', async () => {
      const { elementos } = await p.leer('/notificaciones', menor);
      const explicita = deCamilo.find((x) => x.explicita)!;
      expect(JSON.stringify(elementos)).not.toContain(explicita.id);
    });
  });

  describe('reportes', () => {
    const reportar = (cookie: string, cuerpo: object) =>
      p.pedir('post', '/reportes', { cookie, cuerpo });

    it('acepta lo que existe, una vez por persona, y no deja leerlos', async () => {
      const cuerpo = {
        tipo: 'publicacion',
        id: deCamilo[0]!.id,
        motivo: 'acoso',
      };
      await reportar(ana, cuerpo).expect(204);
      await reportar(ana, cuerpo).expect(204);
      const datos = await p.leer('/cuentas/yo/datos', ana);
      expect(datos.reportesQueHiciste).toHaveLength(1);
      await reportar(ana, { ...cuerpo, id: NADIE }).expect(404);
      await reportar(ana, { ...cuerpo, motivo: 'porque-si' }).expect(400);
      await reportar(ana, { ...cuerpo, estado: 'atendido' }).expect(400);
      await p.pedir('get', '/reportes', { cookie: ana }).expect(404);
    });
  });

  it('"Descargar mis datos" trae lo propio y nada ajeno; al borrar la cuenta se va todo', async () => {
    const datos = await p.leer('/cuentas/yo/datos', luis);
    expect(datos.artistasQueSigues).toHaveLength(2);
    expect(datos.playlists[0].canciones).toHaveLength(3);
    expect(datos.comentarios.length).toBeGreaterThan(0);
    expect(JSON.stringify(datos)).not.toMatch(/oyente-ana|repetición/);

    const id = deCamilo[0]!.id;
    await p
      .pedir('delete', '/cuentas/yo', {
        cookie: luis,
        cuerpo: { contrasena: 'escena-de-prueba' },
      })
      .expect((r) => expect(r.status).toBeLessThan(300));
    expect(
      JSON.stringify(await p.leer(`/publicaciones/${id}/comentarios`)),
    ).not.toContain('Me recordó a mi papá');
    const { playlists } = await p.leer('/buscar?q=domingo');
    expect(playlists).toHaveLength(0);
  });
});
