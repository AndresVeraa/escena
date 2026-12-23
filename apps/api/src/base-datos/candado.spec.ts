import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tomarCandado } from './candado.js';

describe('tomarCandado', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'escena-candado-'));
  const archivo = join(carpeta, 'base.candado');
  afterAll(() => rmSync(carpeta, { recursive: true }));

  it('el segundo se detiene con un aviso claro hasta que el primero suelta', async () => {
    const soltar = await tomarCandado(archivo, 0);
    await expect(tomarCandado(archivo, 0)).rejects.toThrow(/Apaga la API/);
    soltar();
    (await tomarCandado(archivo, 0))();
    expect(existsSync(archivo)).toBe(false);
  });

  it('ignora el candado de un programa que ya no existe', async () => {
    writeFileSync(archivo, '999999999');
    (await tomarCandado(archivo, 0))();
  });
});
