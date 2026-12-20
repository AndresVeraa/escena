// Las fechas se muestran siempre en hora de Colombia, se vean desde donde se vean.
const ZONA = 'America/Bogota';

const formatoLargo = new Intl.DateTimeFormat('es-CO', {
  timeZone: ZONA,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const formatoHora = new Intl.DateTimeFormat('es-CO', {
  timeZone: ZONA,
  hour: 'numeric',
  minute: '2-digit',
});
const formatoCorto = new Intl.DateTimeFormat('es-CO', {
  timeZone: ZONA,
  day: 'numeric',
  month: 'short',
});

/** "sábado, 30 de enero de 2027" */
export const fechaLarga = (iso: string) => formatoLargo.format(new Date(iso));
/** "8:00 p. m." */
export const hora = (iso: string) => formatoHora.format(new Date(iso));
/** "30 ene" */
export function fechaCorta(iso: string): string {
  const partes = formatoCorto.formatToParts(new Date(iso));
  const dia = partes.find((p) => p.type === 'day')?.value ?? '';
  const mes = (partes.find((p) => p.type === 'month')?.value ?? '').replace(
    '.',
    '',
  );
  return `${dia} ${mes}`;
}

/** Fechas que aún no pasaron, de la más cercana a la más lejana. */
export function proximas<T extends { fecha: string }>(
  fechas: readonly T[],
  ahora = new Date(),
): T[] {
  return fechas
    .filter((f) => new Date(f.fecha).getTime() >= ahora.getTime())
    .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
}
