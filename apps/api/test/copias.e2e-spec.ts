import { randomBytes } from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import type { Almacen } from '../src/archivos/almacen.js';
import {
  abrirPgliteVacia,
  MIGRACIONES,
  type BaseDatos,
} from '../src/base-datos/base-datos.js';
import { abrir, cerrar } from '../src/copias/cifrado.js';
import { exportar, restaurar } from '../src/copias/copia.js';
import { Deposito, nombreDeCopia } from '../src/copias/deposito.js';
import { sembrar } from '../src/semilla/semilla.js';

const CLAVE = randomBytes(32);

async function* de(lineas: string[]) {
  yield* lineas;
}
async function juntar(lineas: AsyncIterable<string>) {
  const todas: string[] = [];
  for await (const l of lineas) todas.push(l);
  return todas;
}

describe('Copia de seguridad', () => {
  let origen: PGlite;
  let archivo: Buffer;

  beforeAll(async () => {
    const base = await abrirPgliteVacia();
    origen = base.cliente;
    await base.migrar(MIGRACIONES);
    const almacen = {
      guardar: async () => {},
      firmar: async (c: string) => c,
    } as unknown as Almacen;
    await sembrar(drizzle({ client: origen }) as unknown as BaseDatos, almacen);
    // Lo que da más problemas al copiar: comillas, saltos, emojis, números enormes y tablas
    // que se numeran solas.
    await origen.query(`update artistas set biografia = $1`, [
      `"Hola", dijo él.\nÑandú 🎸 \\ {"tabla":"usuarios"}\r\u2028\u2029fin`,
    ]);
    await origen.exec(
      `insert into acciones_moderacion (id, moderador_id, moderador, accion) values (9007199254740993, gen_random_uuid(), 'x', 'prueba')`,
    );
    await origen.exec(
      `insert into limites (clave, intentos, reinicia_en) values ('secreta', 3, now())`,
    );
    archivo = await cerrar(exportar(origen), CLAVE);
  });
  afterAll(() => origen.close());

  it('se restaura igual, fila por fila', async () => {
    const base = await abrirPgliteVacia();
    try {
      const { conteos } = await restaurar(
        abrir(archivo, CLAVE),
        base.cliente,
        base.migrar,
      );
      expect(conteos.artistas).toBe(6);
      // La prueba más fuerte: la copia de la copia es idéntica (menos la fecha).
      const sinFecha = async (c: PGlite) =>
        (await juntar(exportar(c))).slice(1).sort();
      expect(await sinFecha(base.cliente)).toEqual(await sinFecha(origen));
      // Lo que se numera solo sigue donde iba, y las reglas entre tablas volvieron.
      const { rows } = await base.cliente.query<{ id: string }>(
        `insert into acciones_moderacion (moderador_id, moderador, accion) values (gen_random_uuid(), 'y', 'otra') returning id::text`,
      );
      expect(rows[0]!.id).toBe('9007199254740994');
      const reglas = async (c: PGlite) =>
        (
          await c.query(
            `select conname, pg_get_constraintdef(oid) as d from pg_constraint order by 1, 2`,
          )
        ).rows;
      expect(await reglas(base.cliente)).toEqual(await reglas(origen));
      const { rows: vacia } = await base.cliente.query('select * from limites');
      expect(vacia).toHaveLength(0);
    } finally {
      await base.cliente.close();
    }
  });

  it('nunca escribe encima de una base que ya tiene tablas', async () => {
    const migrar = vi.fn();
    await expect(
      restaurar(abrir(archivo, CLAVE), origen, migrar),
    ).rejects.toThrow('vacía');
    expect(migrar).not.toHaveBeenCalled();
  });

  it('una copia incompleta o con datos sueltos no deja nada a medias', async () => {
    const lineas = await juntar(abrir(archivo, CLAVE));
    const i = lineas.findIndex((l) => l === '{"tabla":"artistas"}');
    for (const malas of [
      lineas.slice(0, -1),
      lineas.filter((_, n) => n !== i + 1),
    ]) {
      const base = await abrirPgliteVacia();
      try {
        await expect(
          restaurar(de(malas), base.cliente, base.migrar),
        ).rejects.toThrow();
        const { rows } = await base.cliente.query('select * from artistas');
        expect(rows).toHaveLength(0);
      } finally {
        await base.cliente.close();
      }
    }
  });

  it('una copia de antes de una migración también sirve', async () => {
    // Como si se hubiera hecho antes de la última: sin su tabla ni su columna.
    const lineas = (await juntar(abrir(archivo, CLAVE))).filter(
      (l) => l !== '{"tabla":"fallas"}',
    );
    const cabecera = JSON.parse(lineas[0]!) as { migraciones: number };
    const fin = JSON.parse(lineas.at(-1)!) as { fin: Record<string, number> };
    delete fin.fin.fallas;
    lineas[0] = JSON.stringify({ ...cabecera, migraciones: 6 });
    lineas[lineas.length - 1] = JSON.stringify(fin);
    const base = await abrirPgliteVacia();
    try {
      await restaurar(de(lineas), base.cliente, base.migrar);
      await base.cliente.query('select reservado_por from codigos_fundador');
      await base.cliente.query('select * from fallas');
    } finally {
      await base.cliente.close();
    }
  });

  it('las líneas no se pierden aunque se tarde en leerlas ni si son largas', async () => {
    const largas = ['ñ'.repeat(200_000), '', '🎸'.repeat(50_000), 'fin'];
    const lineas = abrir(await cerrar(de(largas), CLAVE), CLAVE);
    await new Promise((r) => setTimeout(r, 200));
    expect(await juntar(lineas)).toEqual(largas);
  });

  it('sin la clave no se lee, y si alguien la cambia se nota', async () => {
    expect(archivo.includes('usuarios')).toBe(false);
    expect(() => abrir(archivo, randomBytes(32))).toThrow('dañada');
    const cambiado = Buffer.from(archivo);
    cambiado[100]! ^= 1;
    expect(() => abrir(cambiado, CLAVE)).toThrow('dañada');
    expect(() => abrir(Buffer.from('otra cosa'), CLAVE)).toThrow('no es');
  });

  it('el depósito guarda con firma y ordena de la más nueva a la más vieja', async () => {
    const pedidos: Request[] = [];
    const deposito = new Deposito(
      {
        cuenta: 'a'.repeat(32),
        claveId: 'b'.repeat(32),
        claveSecreta: 'c'.repeat(64),
        bucket: 'escena-copias',
      },
      (async (r: Request) => {
        pedidos.push(r);
        return new Response(
          [
            'escena-2027-01-01-060500.copia',
            'escena-2027-01-02-060500.copia',
            'otro.txt',
          ]
            .map((k) => `<Contents><Key>${k}</Key><Size>9</Size></Contents>`)
            .join(''),
        );
      }) as typeof fetch,
    );
    const nombre = nombreDeCopia(new Date('2027-01-15T06:05:00Z'));
    expect(nombre).toBe('escena-2027-01-15-060500.copia');
    await deposito.guardar(nombre, archivo);
    expect(pedidos[0]!.url).toBe(
      `https://${'a'.repeat(32)}.r2.cloudflarestorage.com/escena-copias/${nombre}`,
    );
    expect(pedidos[0]!.headers.get('authorization')).toContain('AWS4-HMAC');
    expect((await deposito.listar()).map((c) => c.nombre)).toEqual([
      'escena-2027-01-02-060500.copia',
      'escena-2027-01-01-060500.copia',
    ]);
    await expect(deposito.leer('../otro')).rejects.toThrow('nombre');
  });
});
