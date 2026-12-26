import { sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

/**
 * Listas largas por partes, de lo más nuevo a lo más viejo. El cursor es la fecha y el
 * id del último elemento: aunque lleguen cosas nuevas, nada se repite ni se salta.
 */
export function antesDe(
  cursor: string | undefined,
  fecha: AnyPgColumn,
  id: AnyPgColumn,
): SQL | undefined {
  if (!cursor) return undefined;
  const [cuando, cual] = cursor.split('_') as [string, string];
  return sql`(${fecha}, ${id}) < (${cuando}::timestamptz, ${cual}::uuid)`;
}

/** Se pide un elemento de más para saber si hay otra página. */
export function cortar<T extends { fecha: Date; id: string }>(
  filas: T[],
  tamano: number,
): { filas: T[]; siguiente: string | null } {
  const ultima = filas[tamano - 1];
  return {
    filas: filas.slice(0, tamano),
    siguiente:
      filas.length > tamano && ultima
        ? `${ultima.fecha.toISOString()}_${ultima.id}`
        : null,
  };
}
