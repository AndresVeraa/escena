import { describe, expect, it } from 'vitest';
import { sinDatosPersonales } from './instrumentation';

describe('sinDatosPersonales', () => {
  it('quita el mensaje y conserva el tipo, el código y las líneas', () => {
    const error = Object.assign(new TypeError('falló con ana@correo.test'), {
      digest: '123',
    });
    const limpio = sinDatosPersonales(error);
    expect(limpio.message).toBe('TypeError · 123');
    expect(limpio.stack).toContain('instrumentation.test.ts');
    expect(limpio.stack).not.toContain('ana@');
  });
});
