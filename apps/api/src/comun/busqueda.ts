import { sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

/** Parecido mínimo (0 a 1) para aceptar un error de escritura: "Camlo" → "Camilo". */
const PARECIDO_MINIMO = 0.4;

const escaparLike = (texto: string) => texto.replace(/[\\%_]/g, '\\$&');

/**
 * Condiciones para buscar en una columna sin importar tildes, mayúsculas ni errores
 * pequeños. `exacta`: contiene lo que se escribió. `parecida`: además, algo similar.
 */
export function buscarEn(columna: AnyPgColumn | SQL, consulta: string) {
  const valor = sql`normalizar(${columna})`;
  const q = sql`normalizar(${consulta}::text)`;
  const patron = `%${escaparLike(consulta)}%`;
  const exacta = sql<boolean>`${valor} like normalizar(${patron}::text)`;
  const parecido = sql<number>`word_similarity(${q}, ${valor})`;
  return {
    exacta,
    parecido,
    parecida: sql<boolean>`(${exacta} or ${parecido} >= ${PARECIDO_MINIMO})`,
    /** Primero lo que empieza igual, después lo que lo contiene y al final lo parecido. */
    orden: sql`case when ${valor} like normalizar(${`${escaparLike(consulta)}%`}::text) then 0 when ${exacta} then 1 else 2 end, ${parecido} desc`,
  };
}
