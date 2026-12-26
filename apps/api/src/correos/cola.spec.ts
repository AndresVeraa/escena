import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import type { BaseDatos } from '../base-datos/base-datos.js';
import { ColaCorreos } from './cola.js';
import { CorreoRechazado } from './correos.js';
import { correosPendientes } from './tablas.js';

const CORREO = { para: 'ana@correo.com', asunto: 'Hola', parrafos: ['x'] };
const HORA = 3_600_000;

describe('ColaCorreos', () => {
  let base: PGlite;
  let db: BaseDatos;
  beforeAll(async () => {
    base = await PGlite.create();
    await base.exec(
      `create table correos_pendientes (id uuid primary key, contenido text not null,
        intentos integer not null default 0, proximo_intento timestamptz not null, creado timestamptz not null)`,
    );
    db = drizzle({ client: base }) as unknown as BaseDatos;
  });
  afterAll(() => base.close());
  beforeEach(() => db.delete(correosPendientes));

  const preparar = (secreto = 's') => {
    const servicio = { enviar: vi.fn(async () => {}) };
    const reporte = { capturar: vi.fn() };
    const cola = new ColaCorreos(db, secreto, servicio, reporte);
    return { servicio, reporte, cola };
  };
  const cuantos = async () =>
    (await db.select().from(correosPendientes)).length;
  const intentos = (n: number) => async () =>
    expect((await db.select().from(correosPendientes))[0]?.intentos).toBe(n);

  it('dos instancias a la vez no envían el mismo correo dos veces', async () => {
    const a = preparar();
    const b = preparar();
    a.servicio.enviar.mockRejectedValue(new Error('caído'));
    for (let i = 0; i < 8; i++) await a.cola.enviar(CORREO);
    await a.cola.onModuleDestroy();
    const c = preparar();
    const luego = new Date(Date.now() + HORA);
    await Promise.all([b.cola.procesar(luego), c.cola.procesar(luego)]);
    const claves = [b, c].flatMap((x) =>
      (x.servicio.enviar.mock.calls as unknown[][]).map((l) => l[1]),
    );
    expect(claves).toHaveLength(8);
    expect(new Set(claves).size).toBe(8);
    expect(await cuantos()).toBe(0);
  });

  it('un correo rechazado no se reintenta, y se avisa', async () => {
    const { servicio, reporte, cola } = preparar();
    servicio.enviar.mockRejectedValue(new CorreoRechazado('422'));
    await cola.enviar(CORREO);
    await vi.waitFor(async () => expect(await cuantos()).toBe(0));
    expect(servicio.enviar).toHaveBeenCalledTimes(1);
    expect(reporte.capturar).toHaveBeenCalledTimes(1);
  });

  it('avisa al tercer intento y se rinde a las 48 horas', async () => {
    const { servicio, reporte, cola } = preparar();
    servicio.enviar.mockRejectedValue(new Error('caído'));
    await cola.enviar(CORREO);
    await vi.waitFor(intentos(1));
    await cola.onModuleDestroy();
    const otra = preparar();
    otra.servicio.enviar.mockRejectedValue(new Error('caído'));
    await otra.cola.procesar(new Date(Date.now() + HORA));
    expect(reporte.capturar).not.toHaveBeenCalled();
    expect(otra.reporte.capturar).not.toHaveBeenCalled();
    await otra.cola.procesar(new Date(Date.now() + 2 * HORA));
    expect(otra.reporte.capturar).toHaveBeenCalledTimes(1);
    await otra.cola.procesar(new Date(Date.now() + 49 * HORA));
    expect(otra.reporte.capturar).toHaveBeenCalledTimes(2);
    expect(await cuantos()).toBe(0);
  });

  it('con otro secreto no se puede leer: se descarta sin enviar nada', async () => {
    const { servicio, cola } = preparar();
    servicio.enviar.mockRejectedValue(new Error('caído'));
    await cola.enviar(CORREO);
    await cola.onModuleDestroy();
    const otra = preparar('otro secreto');
    await otra.cola.procesar(new Date(Date.now() + HORA));
    expect(otra.servicio.enviar).not.toHaveBeenCalled();
    expect(otra.reporte.capturar).toHaveBeenCalledTimes(1);
    expect(await cuantos()).toBe(0);
  });
});
