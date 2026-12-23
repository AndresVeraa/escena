import { abrirBaseLocal, type Conexion } from '../../base-datos/base-datos.js';
import { leerEntorno } from '../../config/entorno.js';
import { Limites } from './limites.js';
import { limites as tabla } from './tablas.js';

describe('Limites (en la base)', () => {
  let conexion: Conexion;
  let limites: Limites;
  const regla = { maximo: 2, minutos: 15 };
  const inicio = new Date('2026-12-22T12:00:00Z');
  const minutosDespues = (m: number) => new Date(inicio.getTime() + m * 60_000);

  beforeAll(async () => {
    conexion = await abrirBaseLocal(
      leerEntorno({ NODE_ENV: 'test', WEB_ORIGIN: 'http://localhost:3000' }),
    );
    limites = new Limites(conexion.db, 'secreto-de-prueba');
  }, 60_000);
  afterAll(() => conexion.cerrar());

  it('deja pasar hasta el máximo y vuelve a cero al terminar la ventana', async () => {
    const intento = (m: number) =>
      limites.consumir('entrar', '192.0.2.1', regla, minutosDespues(m));
    expect([await intento(0), await intento(1), await intento(2)]).toEqual([
      true,
      true,
      false,
    ]);
    expect(await intento(14)).toBe(false);
    expect(await intento(15)).toBe(true);
  });

  it('cuenta aparte a cada quien y cada acción, y no pierde intentos simultáneos', async () => {
    const r = await Promise.all(
      Array.from({ length: 5 }, () =>
        limites.consumir('entrar', '192.0.2.2', regla, inicio),
      ),
    );
    expect(r.filter(Boolean)).toHaveLength(2);
    expect(await limites.consumir('otra', '192.0.2.2', regla, inicio)).toBe(
      true,
    );
  });

  it('no guarda la IP en claro', async () => {
    const filas = await conexion.db.select().from(tabla);
    expect(filas.length).toBeGreaterThan(0);
    expect(JSON.stringify(filas)).not.toContain('192.0.2');
  });
});
