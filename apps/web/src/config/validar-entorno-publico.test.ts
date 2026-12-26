import { describe, expect, it } from 'vitest';
import { validarEntornoPublico } from './validar-entorno-publico';

const buenas = {
  NODE_ENV: 'production',
  API_URL: 'http://api.railway.internal:3001',
  ORIGEN_ARCHIVOS: 'https://cuenta.r2.cloudflarestorage.com',
  NEXT_PUBLIC_CORREO_CONTACTO: 'hola@ejemplo.com',
} as const;

describe('configuración de la web para producción', () => {
  it('acepta la configuración completa', () => {
    expect(() => validarEntornoPublico(buenas)).not.toThrow();
  });
  it.each([
    [
      'API sin cifrar fuera de la red privada',
      { API_URL: 'http://ejemplo.com' },
    ],
    [
      'origen con ruta (rompería la CSP)',
      { ORIGEN_ARCHIVOS: 'https://a.co/x' },
    ],
    ['origen sin https', { ORIGEN_ARCHIVOS: 'http://a.co' }],
    ['portada desconocida', { PORTADA: 'si' }],
    ['sin correo de contacto', { NEXT_PUBLIC_CORREO_CONTACTO: undefined }],
  ])('se detiene: %s', (_, cambio) => {
    expect(() => validarEntornoPublico({ ...buenas, ...cambio })).toThrow(
      /No se puede compilar/,
    );
  });
});
