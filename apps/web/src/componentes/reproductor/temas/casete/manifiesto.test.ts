import { describe, expect, it } from 'vitest';
import {
  geometriaCasete,
  manifiestoCaseteSchema,
  TEMA_CASETE,
} from './manifiesto';

describe('manifiesto del casete', () => {
  it('el manifiesto del tema es válido', () => {
    expect(TEMA_CASETE.version).toBe(1);
  });

  it('el rollo del casete corto es más pequeño que el del normal', () => {
    const { rollos } = geometriaCasete(TEMA_CASETE);
    expect(rollos.normal.lleno).toBe(1);
    expect(rollos.corto.lleno).toBeLessThan(1);
    expect(rollos.corto.eje).toBe(rollos.normal.eje);
  });

  it('rechaza rollos que se tocarían', () => {
    const malo = structuredClone(TEMA_CASETE);
    malo.carretes.rollo.lleno.normal = 300;
    expect(manifiestoCaseteSchema.safeParse(malo).success).toBe(false);
  });

  it('solo acepta sonidos de la carpeta del tema', () => {
    const malo = structuredClone(TEMA_CASETE);
    malo.sonidos.tecla = 'https://ejemplo.com/tecla.wav';
    expect(manifiestoCaseteSchema.safeParse(malo).success).toBe(false);
  });
});
