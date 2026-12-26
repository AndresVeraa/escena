import { claveValida, direccionDe } from './almacen.js';
import { AlmacenLocal } from './almacen-local.js';
import { AlmacenR2 } from './almacen-r2.js';

describe('claveValida', () => {
  it.each(['ejemplo/calle-diez.m4a', 'a/b/c.webp'])('acepta %s', (c) =>
    expect(claveValida(c)).toBe(true),
  );
  it.each([
    '../a.txt',
    '/a.txt',
    'a/../b.txt',
    'a//b.txt',
    'C:\\a.txt',
    'a',
    '',
  ])('rechaza "%s"', (c) => expect(claveValida(c)).toBe(false));
});

describe('AlmacenR2', () => {
  const crear = (pedir = vi.fn<typeof fetch>()) => ({
    pedir,
    almacen: new AlmacenR2(
      {
        cuenta: 'a'.repeat(32),
        claveId: 'clave-de-prueba',
        claveSecreta: 'secreto-de-prueba',
        bucket: 'escena',
      },
      pedir,
    ),
  });

  it('firma direcciones de corta duración que no cambian durante la hora', async () => {
    const { almacen } = crear();
    const una = await almacen.firmar('ejemplo/calle-diez.m4a');
    const url = new URL(una);
    expect(url.protocol).toBe('https:');
    expect(url.pathname).toBe('/escena/ejemplo/calle-diez.m4a');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('7200');
    expect(url.searchParams.get('X-Amz-Date')).toMatch(/^\d{8}T\d{2}0000Z$/);
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
    expect(una).not.toContain('secreto-de-prueba');
    expect(await almacen.firmar('ejemplo/calle-diez.m4a')).toBe(una);
  });

  it('sube con firma y avisa si R2 lo rechaza', async () => {
    const { almacen, pedir } = crear();
    pedir.mockResolvedValueOnce(new Response(null, { status: 200 }));
    await almacen.guardar('a/b.webp', Buffer.from('x'), 'image/webp');
    const peticion = pedir.mock.calls[0]![0] as Request;
    expect(peticion.method).toBe('PUT');
    expect(peticion.headers.get('Authorization')).toContain('AWS4-HMAC-SHA256');
    pedir.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(
      almacen.guardar('a/b.webp', Buffer.from('x'), 'image/webp'),
    ).rejects.toThrow(/403/);
    await expect(almacen.firmar('../otro.txt')).rejects.toThrow();
  });
});

describe('AlmacenLocal', () => {
  it('solo reconoce sus propias direcciones, sin vencer', async () => {
    const almacen = new AlmacenLocal('memoria', 'secreto');
    try {
      const url = await direccionDe(almacen, 'a/b.m4a');
      const [, , , vence, firma] = url.split('/') as string[];
      expect(almacen.comprobar('a/b.m4a', Number(vence), firma!)).toBe(true);
      expect(almacen.comprobar('a/c.m4a', Number(vence), firma!)).toBe(false);
      expect(almacen.comprobar('a/b.m4a', NaN, firma!)).toBe(false);
      vi.useFakeTimers({ now: Number(vence) + 1 });
      expect(almacen.comprobar('a/b.m4a', Number(vence), firma!)).toBe(false);
    } finally {
      vi.useRealTimers();
      almacen.cerrar();
    }
  });

  it('lo público de la web no se firma', async () => {
    const almacen = new AlmacenLocal('memoria', 'secreto');
    expect(await direccionDe(almacen, '/demo/a.webp')).toBe('/demo/a.webp');
    almacen.cerrar();
  });
});
