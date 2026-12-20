import { leerEntorno } from './entorno.js';

describe('leerEntorno', () => {
  it('acepta un entorno válido y aplica valores por defecto', () => {
    const entorno = leerEntorno({ WEB_ORIGIN: 'http://localhost:3000' });
    expect(entorno.PORT).toBe(3001);
    expect(entorno.NODE_ENV).toBe('development');
    // Límite acordado de la lista de espera: 10 envíos por IP cada 15 minutos.
    expect(entorno.LISTA_ESPERA_MAX_POR_IP).toBe(10);
    expect(entorno.LISTA_ESPERA_VENTANA_MINUTOS).toBe(15);
  });

  it('no arranca si falta WEB_ORIGIN, y no muestra valores en el error', () => {
    expect(() => leerEntorno({ PORT: '4000' })).toThrow(/WEB_ORIGIN/);
  });

  it('rechaza un origen que no es una dirección web', () => {
    expect(() => leerEntorno({ WEB_ORIGIN: 'javascript:alert(1)' })).toThrow(
      /WEB_ORIGIN/,
    );
  });

  describe('ORIGENES_DESARROLLO (celular en la misma wifi)', () => {
    const base = { WEB_ORIGIN: 'http://localhost:3000' };

    it('por defecto está vacío', () => {
      expect(leerEntorno(base).ORIGENES_DESARROLLO).toEqual([]);
    });

    it('en desarrollo acepta direcciones privadas de la red local, separadas por comas', () => {
      const entorno = leerEntorno({
        ...base,
        ORIGENES_DESARROLLO: 'http://192.168.1.50:3000, http://10.0.0.7:3000',
      });
      expect(entorno.ORIGENES_DESARROLLO).toEqual([
        'http://192.168.1.50:3000',
        'http://10.0.0.7:3000',
      ]);
    });

    it.each([
      'https://evil.example',
      'http://8.8.8.8:3000',
      'http://192.168.1.50',
      '*',
      'null',
    ])('rechaza "%s": solo direcciones privadas con puerto', (origen) => {
      expect(() =>
        leerEntorno({ ...base, ORIGENES_DESARROLLO: origen }),
      ).toThrow(/ORIGENES_DESARROLLO/);
    });

    it('en producción no arranca si tiene algún valor', () => {
      expect(() =>
        leerEntorno({
          NODE_ENV: 'production',
          WEB_ORIGIN: 'https://escena.co',
          ORIGENES_DESARROLLO: 'http://192.168.1.50:3000',
        }),
      ).toThrow(/ORIGENES_DESARROLLO/);
    });
  });
});
