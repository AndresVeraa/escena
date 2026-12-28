import type { Cifra } from '@escena/tipos';

/** Cambio en % frente al periodo anterior. Sin nada con qué comparar, null. */
export function variacion({ valor, anterior }: Cifra): number | null {
  if (!anterior) return null;
  return Math.round(((valor - anterior) / anterior) * 100);
}

/** Tope del eje: el siguiente número redondo (1, 2 o 5 por una potencia de diez). */
export function topeRedondo(maximo: number): number {
  if (maximo <= 5) return 5;
  const base = 10 ** Math.floor(Math.log10(maximo));
  return [1, 2, 5, 10].map((n) => n * base).find((n) => n >= maximo)!;
}
