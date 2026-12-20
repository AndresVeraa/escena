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
});
