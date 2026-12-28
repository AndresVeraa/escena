import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ARCHIVOS = 'https://archivos.example.com';

async function politicaEnProduccion() {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('ORIGEN_ARCHIVOS', ARCHIVOS);
  const { proxy } = await import('./proxy');
  const politica = proxy(
    new NextRequest('https://escena.example/'),
  ).headers.get('Content-Security-Policy')!;
  return Object.fromEntries(
    politica.split('; ').map((d) => {
      const [nombre, ...valores] = d.split(' ');
      return [nombre!, valores.filter(Boolean)];
    }),
  );
}

describe('Política de seguridad en producción', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('deja cargar de R2 las fotos, el audio y los datos de los medidores, y nada más', async () => {
    const p = await politicaEnProduccion();
    for (const d of ['img-src', 'media-src', 'connect-src'])
      expect(p[d], d).toContain(ARCHIVOS);
    for (const d of ['script-src', 'style-src', 'default-src', 'form-action'])
      expect(p[d], d).not.toContain(ARCHIVOS);
  });

  it('no permite código ni estilos en línea', async () => {
    const todo = JSON.stringify(await politicaEnProduccion());
    expect(todo).not.toContain('unsafe-');
  });

  it('un formulario nunca se envía solo: la contraseña quedaría en la dirección', async () => {
    expect((await politicaEnProduccion())['form-action']).toEqual(["'none'"]);
  });
});
