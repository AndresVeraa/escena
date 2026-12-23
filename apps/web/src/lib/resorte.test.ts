import { describe, expect, it } from 'vitest';
import { enReposo, pasoResorte, RESORTES, type EstadoResorte } from './resorte';

/** Simula `segundos` a 60 fotogramas por segundo y devuelve cada valor. */
function simular(
  config: (typeof RESORTES)[keyof typeof RESORTES],
  segundos: number,
  desde = 0,
  hasta = 1,
) {
  let estado: EstadoResorte = { valor: desde, velocidad: 0 };
  const valores: number[] = [];
  for (let t = 0; t < segundos; t += 1 / 60) {
    estado = pasoResorte(estado, hasta, 1 / 60, config);
    valores.push(estado.valor);
  }
  return { estado, valores };
}

describe('resorte', () => {
  it('llega al destino y se queda quieto', () => {
    for (const config of Object.values(RESORTES)) {
      const { estado } = simular(config, 2);
      expect(enReposo(estado, 1)).toBe(true);
    }
  });

  it('la portada que viaja se ve llegar en menos de medio segundo', () => {
    const { valores } = simular(RESORTES.viaje, 1);
    const cerca = valores.findIndex((v) => Math.abs(v - 1) < 0.02);
    expect(cerca).toBeGreaterThan(0);
    expect(cerca / 60).toBeLessThan(0.5);
  });

  it('casi no se pasa del destino (como mucho un 3 %)', () => {
    for (const config of [RESORTES.viaje, RESORTES.firme]) {
      const { valores } = simular(config, 2);
      expect(Math.max(...valores)).toBeLessThan(1.03);
    }
  });

  it('no salta si el navegador entrega un fotograma muy largo (pestaña oculta)', () => {
    const estado = pasoResorte(
      { valor: 0, velocidad: 0 },
      1,
      5,
      RESORTES.suave,
    );
    expect(Number.isFinite(estado.valor)).toBe(true);
    expect(estado.valor).toBeGreaterThanOrEqual(0);
    expect(estado.valor).toBeLessThanOrEqual(1.1);
  });

  it('funciona hacia atrás y con recorridos en píxeles', () => {
    const { estado } = simular(RESORTES.firme, 2, 600, 0);
    expect(enReposo(estado, 0, 600)).toBe(true);
  });

  it('un dt negativo o cero no cambia nada', () => {
    const inicio = { valor: 0.3, velocidad: 2 };
    expect(pasoResorte(inicio, 1, 0, RESORTES.suave)).toEqual(inicio);
    expect(pasoResorte(inicio, 1, -1, RESORTES.suave)).toEqual(inicio);
  });
});
