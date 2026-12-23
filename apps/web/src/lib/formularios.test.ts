import { describe, expect, it } from 'vitest';
import { ingresoSchema, registroSchema } from '@escena/tipos';
import { fechaIso, formatearFecha, rutaInterna, validar } from './formularios';

describe('fechas de los formularios', () => {
  it('pone las barras y descarta lo que no es número', () => {
    expect(formatearFecha('2')).toBe('2');
    expect(formatearFecha('2407')).toBe('24/07');
    expect(formatearFecha('24072000')).toBe('24/07/2000');
    expect(formatearFecha('24-07-2000999')).toBe('24/07/2000');
  });
  it('pasa a AAAA-MM-DD solo si está completa', () => {
    expect(fechaIso('24/07/2000')).toBe('2000-07-24');
    expect(fechaIso('24/07/20')).toBe('');
  });
});

describe('rutaInterna', () => {
  it('acepta rutas propias', () => {
    expect(rutaInterna('/artista-de-ejemplo', '/ajustes')).toBe(
      '/artista-de-ejemplo',
    );
  });
  it('rechaza otros sitios y trucos', () => {
    for (const mala of [
      'https://ajeno.example',
      '//ajeno.example',
      '/\\ajeno.example',
      'javascript:alert(1)',
      '/a?b=//x',
      undefined,
      ['/a'],
    ])
      expect(rutaInterna(mala, '/ajustes')).toBe('/ajustes');
  });
});

describe('validar', () => {
  it('da un mensaje en español por campo', () => {
    const { errores } = validar(registroSchema, {
      nombreUsuario: 'a',
      correo: 'mal',
      contrasena: 'corta',
      fechaNacimiento: '',
      acepta: false,
      versionConsentimiento: '2026-12-22',
    });
    expect(Object.keys(errores!).sort()).toEqual([
      'acepta',
      'contrasena',
      'correo',
      'fechaNacimiento',
      'nombreUsuario',
    ]);
    expect(Object.values(errores!).join()).not.toMatch(/invalid|expected|too/i);
    expect(
      validar(ingresoSchema, { correo: 'a@b.co', contrasena: '' }).errores,
    ).toEqual({ contrasena: 'Completa este campo.' });
  });
});
