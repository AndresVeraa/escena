/** Mes como "2027-01". */
export type Mes = string;

export const mesDe = (dia: string): Mes => dia.slice(0, 7);

export function moverMes(mes: Mes, pasos: number): Mes {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + pasos, 1)).toISOString().slice(0, 7);
}

/** Semanas del mes, de lunes a domingo. Los días de otros meses van como null. */
export function semanasDe(mes: Mes): (string | null)[][] {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  const primero = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7;
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const celdas: (string | null)[] = [
    ...Array.from({ length: primero }, () => null),
    ...Array.from(
      { length: dias },
      (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`,
    ),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);
  return Array.from({ length: celdas.length / 7 }, (_, i) =>
    celdas.slice(i * 7, i * 7 + 7),
  );
}

const nombreMes = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
});
/** "enero de 2027" */
export const mesEnPalabras = (mes: Mes) =>
  nombreMes.format(new Date(`${mes}-01T00:00:00Z`));
