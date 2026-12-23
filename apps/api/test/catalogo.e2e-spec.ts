import { artistaPublicoSchema } from '@escena/tipos';
import { ARTISTAS_DE_EJEMPLO } from '../src/semilla/artistas-ejemplo.js';
import { sembrar } from '../src/semilla/semilla.js';
import { crearApp, type Prueba } from './ayudas.js';

describe('GET /artistas/:slug (e2e)', () => {
  let p: Prueba;
  const pedir = (ruta: string) => p.pedir('get', ruta);

  beforeAll(async () => {
    p = await crearApp();
    await sembrar(p.db);
  });
  afterAll(() => p.cerrar());

  it('la base devuelve exactamente el artista sembrado, sin campos internos ni repetidos', async () => {
    await sembrar(p.db); // Sembrar dos veces no repite nada.
    const r = await pedir('/artistas/artista-de-ejemplo').expect(200);
    expect(r.body).toEqual(ARTISTAS_DE_EJEMPLO[0]);
    expect(r.headers['cache-control']).toBe('public, max-age=60');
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
      r.body.lanzamientos[0].canciones.map((c: { id: string }) => c.id),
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
});
