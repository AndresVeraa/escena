import { ReporteSentry, sinDatosPersonales } from './reporte.js';

const conDatos = () => {
  const causa = Object.assign(new Error('Key (email)=(ana@correo.com)'), {
    code: '23505',
  });
  return new Error('Failed query: insert… params: ana@correo.com,clave', {
    cause: causa,
  });
};

describe('Reporte de errores', () => {
  it('quita el mensaje y deja el código y las líneas del programa', () => {
    const limpio = sinDatosPersonales(conDatos());
    const todo = `${limpio.message}\n${limpio.stack}`;
    expect(todo).not.toMatch(/ana@|params|clave/);
    expect(limpio.message).toBe('Error · 23505');
    expect(limpio.stack).toContain('reporte.spec');
  });

  it('a Sentry solo llega el error limpio, el método y la ruta sin ids', () => {
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const captureException = vi.fn();
    new ReporteSentry({ captureException }).capturar(conDatos(), {
      metodo: 'GET',
      ruta: '/playlists/:id',
    });
    const [error, contexto] = captureException.mock.calls[0]!;
    expect(String((error as Error).stack)).not.toContain('ana@');
    expect((error as Error).cause).toBeUndefined();
    expect(contexto).toEqual({
      tags: { metodo: 'GET', ruta: '/playlists/:id' },
    });
    vi.restoreAllMocks();
  });
});
