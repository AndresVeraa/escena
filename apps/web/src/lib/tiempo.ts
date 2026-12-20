/** 84 → "1:24"; 3725 → "1:02:05". Valores inválidos → "0:00". */
export function formatearTiempo(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos < 0) return '0:00';
  const total = Math.floor(segundos);
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const resto = String(total % 60).padStart(2, '0');
  return horas > 0
    ? `${horas}:${String(minutos).padStart(2, '0')}:${resto}`
    : `${minutos}:${resto}`;
}

/** Texto para lectores de pantalla: "1 minuto 24 segundos de 3 minutos 48 segundos". */
export function tiempoEnPalabras(segundos: number): string {
  const total = Math.max(
    0,
    Math.floor(Number.isFinite(segundos) ? segundos : 0),
  );
  const minutos = Math.floor(total / 60);
  const resto = total % 60;
  const partes = [];
  if (minutos > 0)
    partes.push(`${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`);
  if (resto > 0 || minutos === 0)
    partes.push(`${resto} ${resto === 1 ? 'segundo' : 'segundos'}`);
  return partes.join(' ');
}
