import { describe, expect, it } from 'vitest';
import {
  cajaDeTecla,
  geometriaCasete,
  manifiestoCaseteSchema,
  TEMA_CASETE,
} from './manifiesto';

describe('manifiesto del casete', () => {
  it('el manifiesto del tema es válido', () => {
    expect(TEMA_CASETE.version).toBe(3);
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

describe('teclas', () => {
  it('la tecla del primer hueco queda donde viene dibujada', () => {
    const c = cajaDeTecla(TEMA_CASETE, 0);
    expect(c.x).toBe(TEMA_CASETE.capas.tecla.x);
    expect(c.ancho).toBe(TEMA_CASETE.capas.tecla.ancho);
  });

  it('en un hueco más angosto la tecla se encoge y sigue centrada', () => {
    const hueco = TEMA_CASETE.teclas.huecos[1]!;
    const c = cajaDeTecla(TEMA_CASETE, 1);
    expect(c.ancho).toBeLessThan(TEMA_CASETE.capas.tecla.ancho);
    expect(c.centro).toBe(hueco.x + hueco.ancho / 2);
  });

  it('rechaza una ventana que se sale de la puerta', () => {
    const malo = structuredClone(TEMA_CASETE);
    malo.ventana.x = malo.puerta.x - 10;
    expect(manifiestoCaseteSchema.safeParse(malo).success).toBe(false);
  });

  it('rechaza huecos que se cruzan', () => {
    const malo = structuredClone(TEMA_CASETE);
    malo.teclas.huecos[2]!.x = 300;
    expect(manifiestoCaseteSchema.safeParse(malo).success).toBe(false);
  });
});
