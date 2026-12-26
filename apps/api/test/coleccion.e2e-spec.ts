import {
  listaCancionesSchema,
  playlistSchema,
  resultadosSchema,
  type ResumenPlaylist,
} from '@escena/tipos';
import { crearApp, type Prueba } from './ayudas.js';

const NADIE = '00000000-0000-4000-8000-000000000000';

describe('Colección, playlists y búsqueda', () => {
  let p: Prueba;
  let ana: string;
  let luis: string;
  let menor: string;
  let canciones: string[];
  const playlistDe = async (cookie: string, nombre: string) =>
    (await p.leer<ResumenPlaylist[]>('/playlists', cookie)).find(
      (x) => x.nombre === nombre,
    )!;

  beforeAll(async () => {
    p = await crearApp();
    await p.sembrar();
    [ana, luis, menor] = [
      await p.como('oyente-ana'),
      await p.como('oyente-luis'),
      await p.como('oyente-menor'),
    ];
    canciones = (
      await p.leer('/artistas/nube-andina')
    ).lanzamientos[0].canciones.map((c: { id: string }) => c.id);
  });
  afterAll(() => p.cerrar());

  it('sin sesión responde 401 en todo lo personal', async () => {
    for (const [metodo, ruta] of [
      ['get', '/coleccion/marcas'],
      ['get', '/coleccion/canciones'],
      ['post', `/coleccion/canciones/${NADIE}`],
      ['delete', `/coleccion/canciones/${NADIE}`],
      ['get', '/playlists'],
      ['post', '/playlists'],
      ['patch', `/playlists/${NADIE}`],
      ['delete', `/playlists/${NADIE}`],
      ['post', `/playlists/${NADIE}/canciones`],
      ['delete', `/playlists/${NADIE}/canciones/${NADIE}`],
      ['patch', `/playlists/${NADIE}/orden`],
    ] as const)
      await p.pedir(metodo, ruta, { cuerpo: {} }).expect(401);
  });

  it('guarda y quita canciones, solo en su colección', async () => {
    const [id] = canciones;
    const guardadas = async (cookie: string) =>
      listaCancionesSchema
        .parse(await p.leer('/coleccion/canciones', cookie))
        .map((c) => c.id);
    await p
      .pedir('post', `/coleccion/canciones/${id}`, { cookie: ana })
      .expect(204);
    expect((await guardadas(ana))[0]).toBe(id);
    expect(await guardadas(luis)).not.toContain(id);
    expect((await p.leer('/coleccion/marcas', ana)).canciones).toContain(id);
    await p
      .pedir('delete', `/coleccion/canciones/${id}`, { cookie: ana })
      .expect(204);
    expect(await guardadas(ana)).not.toContain(id);
    await p
      .pedir('post', `/coleccion/canciones/${NADIE}`, { cookie: ana })
      .expect(404);
  });

  describe('playlists', () => {
    it('la privada no existe para los demás; la pública se ve sin sesión', async () => {
      const privada = await playlistDe(ana, 'Solo mía');
      const publica = await playlistDe(ana, 'Para la carretera');
      const ruta = `/playlists/${privada.id}`;
      expect((await p.leer(ruta, ana)).mia).toBe(true);
      await p.pedir('get', ruta).expect(404);
      await p.pedir('get', ruta, { cookie: luis }).expect(404);
      const vista = playlistSchema.parse(
        await p.leer(`/playlists/${publica.id}`),
      );
      expect(vista).toMatchObject({ mia: false, autor: 'oyente-ana' });
      expect(vista.canciones).toHaveLength(4);
      expect(vista.portadas).toHaveLength(4);
    });

    it('nadie cambia ni borra la de otra persona', async () => {
      const [cancionId] = canciones;
      for (const [nombre, estado] of [
        ['Para la carretera', 403],
        ['Solo mía', 404],
      ] as const) {
        const { id } = await playlistDe(ana, nombre);
        const antes = await p.leer(`/playlists/${id}`, ana);
        for (const [metodo, ruta, cuerpo] of [
          ['patch', `/playlists/${id}`, { nombre: 'Tomada' }],
          ['patch', `/playlists/${id}`, { publica: true }],
          ['post', `/playlists/${id}/canciones`, { cancionId }],
          ['patch', `/playlists/${id}/orden`, { canciones: [cancionId] }],
          [
            'delete',
            `/playlists/${id}/canciones/${antes.canciones[0].id}`,
            undefined,
          ],
          ['delete', `/playlists/${id}`, undefined],
        ] as const)
          await p.pedir(metodo, ruta, { cookie: luis, cuerpo }).expect(estado);
        const despues = await p.leer(`/playlists/${id}`, ana);
        expect(despues.nombre).toBe(nombre);
        expect(despues.cantidad).toBe(antes.cantidad);
      }
    });

    it('crear, agregar sin repetir, ordenar, quitar y borrar', async () => {
      const { body } = await p
        .pedir('post', '/playlists', {
          cookie: luis,
          cuerpo: { nombre: 'Nueva', cancionId: canciones[0] },
        })
        .expect(201);
      const ruta = `/playlists/${body.id}`;
      const orden = async () =>
        (await p.leer(ruta, luis)).canciones.map((c: { id: string }) => c.id);
      expect((await p.leer(ruta, luis)).publica).toBe(false);
      for (const cancionId of [canciones[1], canciones[2], canciones[1]])
        await p
          .pedir('post', `${ruta}/canciones`, {
            cookie: luis,
            cuerpo: { cancionId },
          })
          .expect(204);
      expect(await orden()).toEqual(canciones.slice(0, 3));
      // La que no viene en la lista queda al final.
      await p
        .pedir('patch', `${ruta}/orden`, {
          cookie: luis,
          cuerpo: { canciones: [canciones[2], canciones[0]] },
        })
        .expect(204);
      expect(await orden()).toEqual([canciones[2], canciones[0], canciones[1]]);
      await p
        .pedir('delete', `${ruta}/canciones/${canciones[0]}`, { cookie: luis })
        .expect(204);
      expect(await orden()).toEqual([canciones[2], canciones[1]]);
      await p.pedir('delete', ruta, { cookie: luis }).expect(204);
      await p.pedir('get', ruta, { cookie: luis }).expect(404);
    });

    it('un menor no puede hacer pública una playlist', async () => {
      const cuerpo = { nombre: 'Del cole' };
      await p
        .pedir('post', '/playlists', {
          cookie: menor,
          cuerpo: { ...cuerpo, publica: true },
        })
        .expect(403);
      const { body } = await p
        .pedir('post', '/playlists', { cookie: menor, cuerpo })
        .expect(201);
      await p
        .pedir('patch', `/playlists/${body.id}`, {
          cookie: menor,
          cuerpo: { publica: true },
        })
        .expect(403);
      await p.pedir('get', `/playlists/${body.id}`).expect(404);
    });

    it('rechaza nombres vacíos y campos que no le tocan al cliente', async () => {
      for (const cuerpo of [
        { nombre: ' ' },
        { nombre: 'x'.repeat(61) },
        { nombre: 'Hola', usuarioId: NADIE },
      ])
        await p
          .pedir('post', '/playlists', { cookie: ana, cuerpo })
          .expect(400);
    });
  });

  describe('búsqueda', () => {
    const buscar = async (q: string) =>
      resultadosSchema.parse(
        await p.leer(`/buscar?q=${encodeURIComponent(q)}`),
      );

    it('no distingue tildes ni mayúsculas, y no sugiere si ya encontró', async () => {
      for (const q of ['camilo rios', 'CAMILO', 'Ríos']) {
        const r = await buscar(q);
        expect(r.artistas.map((a) => a.slug)).toContain('camilo-rios');
        expect(r.sugerencia).toBeNull();
      }
      expect((await buscar('malecon')).canciones[0]?.titulo).toBe('Malecón');
      expect((await buscar('pamplona')).artistas[0]?.slug).toBe('nube-andina');
    });

    it('con un error de escritura encuentra y pregunta "¿Quisiste decir…?"', async () => {
      const r = await buscar('Camlo');
      expect(r.artistas[0]?.slug).toBe('camilo-rios');
      expect(r.sugerencia).toBe('Camilo Ríos');
      expect(await buscar('zzzqqq')).toEqual({
        artistas: [],
        canciones: [],
        playlists: [],
        sugerencia: null,
      });
    });

    it('solo encuentra playlists públicas', async () => {
      expect((await buscar('carretera')).playlists).toHaveLength(1);
      expect((await buscar('solo mia')).playlists).toHaveLength(0);
    });

    it('trata los símbolos como texto y limita la cantidad de búsquedas', async () => {
      for (const q of ['%%', '__', "' or 1=1 --", '\\\\'])
        expect((await buscar(q)).artistas).toHaveLength(0);
      await p.pedir('get', '/buscar?q=a').expect(400);
      const ip = '198.51.100.77';
      const r = await Promise.all(
        Array.from({ length: 121 }, () =>
          p.pedir('get', '/buscar?q=nube', { ip }),
        ),
      );
      expect(r.filter((x) => x.status === 429)).toHaveLength(1);
    });
  });
});
