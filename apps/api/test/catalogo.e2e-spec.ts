import {
  artistaPublicoSchema,
  explorarSchema,
  paginaCancionSchema,
} from '@escena/tipos';
import { crearApp, type Prueba } from './ayudas.js';

describe('GET /artistas/:slug (e2e)', () => {
  let p: Prueba;
  const pedir = (ruta: string) => p.pedir('get', ruta);

  beforeAll(async () => {
    p = await crearApp();
    await p.sembrar();
  });
  afterAll(() => p.cerrar());

  it('sembrar dos veces no repite nada, y sin sesión se puede guardar un minuto', async () => {
    await p.sembrar();
    const r = await pedir('/artistas/artista-de-ejemplo').expect(200);
    expect(r.body.lanzamientos).toHaveLength(1);
    expect(r.headers['cache-control']).toBe('public, max-age=60');
    expect(r.headers.vary).toContain('Cookie');
    const cookie = await p.como('oyente-ana');
    const con = await p
      .pedir('get', '/artistas/artista-de-ejemplo', { cookie })
      .expect(200);
    expect(con.headers['cache-control']).toBe('no-store');
  });

  it('no publica campos internos, como la cuenta que maneja al artista', async () => {
    const r = await pedir('/artistas/camilo-rios').expect(200);
    expect(r.body).not.toHaveProperty('usuarioId');
    expect(JSON.stringify(r.body)).not.toMatch(/usuario|escena\.test/);
    expect(r.body).toEqual(artistaPublicoSchema.parse(r.body));
  });

  it('es pública y devuelve el perfil con el formato del esquema compartido', async () => {
    const r = await pedir('/artistas/artista-de-ejemplo').expect(200);
    expect(() => artistaPublicoSchema.parse(r.body)).not.toThrow();
    expect(r.body.esEjemplo).toBe(true);
    // Las tres canciones de ejemplo forman el EP "Entre ríos", en orden.
    expect(r.body.lanzamientos).toHaveLength(1);
    expect(r.body.lanzamientos[0]).toMatchObject({
      titulo: 'Entre ríos',
      tipo: 'ep',
    });
    expect(
      r.body.lanzamientos[0].canciones.map((c: { slug: string }) => c.slug),
    ).toEqual(['atardecer-en-el-zulia', 'calle-diez', 'brisa-del-pamplonita']);
    // El artista eligió el tocadiscos; cada canción trae la envolvente para los medidores del casete.
    expect(r.body.tema).toBe('tocadiscos');
    expect(r.body.lanzamientos[0].canciones[1].envolventeUrl).toBe(
      '/demo/envolventes/calle-diez.json',
    );
  });

  it('no distingue mayúsculas', async () => {
    await pedir('/artistas/Artista-De-Ejemplo').expect(200);
  });

  it('responde 404 si el artista no existe', async () => {
    const r = await pedir('/artistas/no-existe-nadie').expect(404);
    expect(r.body.message).toBe('No encontramos este artista.');
  });

  it('responde lo mismo (404) con un nombre reservado o con formato inválido', async () => {
    for (const ruta of [
      '/artistas/admin',
      '/artistas/3scena',
      '/artistas/a',
      '/artistas/%3Cscript%3E',
    ]) {
      const r = await pedir(ruta).expect(404);
      expect(JSON.stringify(r.body)).not.toContain('script');
    }
  });

  it('solo trae enlaces https', async () => {
    const r = await pedir('/artistas/artista-de-ejemplo').expect(200);
    for (const enlace of r.body.enlaces)
      expect(enlace.url).toMatch(/^https:\/\//);
  });

  it('no acepta escribir: POST a la misma ruta queda cerrado o no existe', async () => {
    const r = await p.pedir('post', '/artistas/artista-de-ejemplo', {
      cuerpo: { nombre: 'x' },
    });
    expect([401, 404]).toContain(r.status);
  });

  it('la página de una canción trae historia y créditos; el pendiente va sin enlace', async () => {
    const r = await pedir(
      '/artistas/artista-de-ejemplo/canciones/atardecer-en-el-zulia',
    ).expect(200);
    const pagina = paginaCancionSchema.parse(r.body);
    expect(pagina.cancion.historia).toContain('historia');
    expect(pagina.creditos.map((c) => [c.artistaSlug, c.pendiente])).toEqual([
      [null, false],
      ['loma-beats', false],
      [null, true],
      [null, false],
    ]);
    await pedir('/artistas/nube-andina/canciones/calle-diez').expect(404);
  });

  it('explorar filtra por ciudad y género, y lo nuevo va primero', async () => {
    const todo = explorarSchema.parse(await p.leer('/explorar'));
    expect(todo.total).toBe(6);
    expect(todo.artistas[0]?.slug).toBe('camilo-rios');
    expect(todo.nuevos[0]?.titulo).toBe('Volver al puente');
    expect(todo.ciudades).toContain('Ocaña');
    const pamplona = await p.leer('/explorar?ciudad=Pamplona&genero=Folk');
    expect(pamplona.artistas.map((a: { slug: string }) => a.slug)).toEqual([
      'nube-andina',
    ]);
    expect(pamplona.nuevos).toHaveLength(1);
  });

  describe('contenido explícito', () => {
    const RUTA = '/artistas/camilo-rios/canciones/sin-permiso';

    it('sin cuenta: se ve el título, pero no se entrega el audio ni la historia', async () => {
      const { cancion } = await p.leer(RUTA);
      expect(cancion).toMatchObject({
        titulo: 'Sin permiso',
        bloqueo: 'cuenta',
        audioUrl: null,
        historia: null,
        envolventeUrl: null,
      });
      expect(await p.leer(`/canciones/${cancion.id}/audio`)).toEqual({
        audioUrl: null,
        hlsUrl: null,
        sinPerdidaUrl: null,
      });
    });

    it('adulto: solo suena cuando lo activa en Ajustes', async () => {
      const cookie = await p.como('oyente-ana');
      expect((await p.leer(RUTA, cookie)).cancion.bloqueo).toBe('ajuste');
      await p
        .pedir('patch', '/cuentas/yo', {
          cookie,
          cuerpo: { mostrarExplicito: true },
        })
        .expect((r) => expect(r.status).toBeLessThan(300));
      const { cancion } = await p.leer(RUTA, cookie);
      expect(cancion.bloqueo).toBeNull();
      expect(cancion.audioUrl).toMatch(/^\/api\/archivos\//);
    });

    it('a un menor ni se le menciona, por ningún camino', async () => {
      const { cancion } = await p.leer(RUTA);
      const cookie = await p.como('oyente-menor');
      await p.pedir('get', RUTA, { cookie }).expect(404);
      await p
        .pedir('get', `/canciones/${cancion.id}/audio`, { cookie })
        .expect(404);
      await p
        .pedir('post', `/coleccion/canciones/${cancion.id}`, { cookie })
        .expect(404);
      for (const ruta of [
        '/artistas/camilo-rios',
        '/explorar',
        '/buscar?q=sin%20permiso',
      ])
        expect(JSON.stringify(await p.leer(ruta, cookie))).not.toContain(
          'Sin permiso',
        );
    });
  });

  describe('archivos', () => {
    const local = (url: string) => url.replace(/^\/api/, '');

    it('el audio se sirve por partes y solo con una firma válida', async () => {
      const { cancion } = await p.leer(
        '/artistas/artista-de-ejemplo/canciones/atardecer-en-el-zulia',
      );
      const ruta = local(cancion.audioUrl);
      const parte = await p
        .pedir('get', ruta)
        .set('Range', 'bytes=0-99')
        .expect(206);
      expect(parte.headers['content-type']).toContain('audio/mp4');
      await p.pedir('get', local(cancion.sinPerdidaUrl)).expect(200);

      const [, , vence, firma] = ruta.split('/') as string[];
      const resto = 'ejemplo/atardecer-en-el-zulia.m4a';
      for (const falsa of [
        `/archivos/${vence}/inventada/${resto}`,
        `/archivos/${Number(vence) + 1}/${firma}/${resto}`,
        `/archivos/${vence}/${firma}/ejemplo/calle-diez.m4a`,
        `/archivos/${vence}/${firma}/..%2F..%2Fsecreto.txt`,
        '/archivos/ejemplo/atardecer-en-el-zulia.m4a',
      ])
        expect((await p.pedir('get', falsa)).status).toBeGreaterThanOrEqual(
          400,
        );
    });
  });
});
