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

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

/** "Ahora", "Hace 5 min", "Hace 2 h", "Hace 3 días" y, después de una semana, "12 dic 2026". */
export function haceCuanto(iso: string, ahora = Date.now()): string {
  const ms = ahora - Date.parse(iso);
  if (ms < MINUTO) return 'Ahora';
  if (ms < HORA) return `Hace ${Math.floor(ms / MINUTO)} min`;
  if (ms < DIA) return `Hace ${Math.floor(ms / HORA)} h`;
  const dias = Math.floor(ms / DIA);
  if (dias < 7) return `Hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
  const ano = new Intl.DateTimeFormat('es-CO', {
    timeZone: ZONA,
    year: 'numeric',
  }).format(new Date(iso));
  return `${fechaCorta(iso)} ${ano}`;
}

/**
 * Día y hora escritos en un formulario → fecha con la zona de Colombia (-05:00, sin horario
 * de verano). null si falta algo.
 */
export function enColombia(dia: string, hora: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^\d{2}:\d{2}$/.test(hora))
    return null;
  const iso = `${dia}T${hora}:00-05:00`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

/** Al revés: "2027-01-31T01:00:00Z" → { dia: "2027-01-30", hora: "20:00" }. */
export function deColombia(iso: string): { dia: string; hora: string } {
  const local = new Date(Date.parse(iso) - 5 * HORA).toISOString();
  return { dia: local.slice(0, 10), hora: local.slice(11, 16) };
}
